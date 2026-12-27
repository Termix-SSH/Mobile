import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { Linking, type View } from "react-native";
import { Spinner } from "@/ui/Spinner";
import { Asset } from "expo-asset";
import { useNetworkState } from "expo-network";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  WebView,
  type WebViewHandle,
  type WebViewMessageEvent,
  webFill,
} from "@/ui/web-view";
import type { ShouldStartLoadRequest } from "react-native-webview/lib/WebViewTypes";
import { CloudOfflineIcon, DownloadIcon, AlertIcon } from "@/ui/icons";
import { useTheme, useThemeColor } from "@/contexts/ThemeContext";
import type { AccountClient } from "@/core/api/AccountClient";
import { fitMessage } from "@/core/plugins/compat";
import { frameFold, sameFold, type FrameRect } from "@/core/plugins/frame-fold";
import { FrameBridge } from "@/core/plugins/frame-bridge";
import { loadFrameBundle, type FrameBundle } from "@/core/plugins/frame-bundle";
import { buildFramePage, frameThemeCss } from "@/core/plugins/frame-page";
import {
  PAGE_RECEIVER,
  parsePageMessage,
  type AppMessage,
  type FrameFold,
  type FrameTheme,
  type FrameViewTarget,
  type ShellCall,
} from "@/core/plugins/frame-protocol";
import type { FramePlugin } from "@/core/plugins/webview";
import { systemLogger } from "@/core/log/logger";
import { Button, Cover, EmptyState, Surface, Text, useConfirm } from "@/ui";
import { readLocalText } from "@/utils/localFile";
import { sameOrigin } from "@/utils/origin";
import { useWindowInfo } from "@/utils/window-class";
import { PluginIcon } from "./PluginIcon";
import { useForeignParts, type PartWebView } from "./ForeignParts";
import type { ForeignKind } from "@/core/plugins/foreign";
import { t } from "@/i18n";

/**
 * How often a page on a folding screen is measured again. A view above it can
 * move it without resizing it (a split pane changing sides), and no layout
 * event says so.
 */
export const FOLD_REMEASURE_MS = 500;

let hostScript: Promise<string> | null = null;

function loadHostScript() {
  if (!hostScript) {
    hostScript = (async () => {
      const [asset] = await Asset.loadAsync([
        require("../../../assets/plugin-host/host.js.html"),
      ]);
      return readLocalText(asset.localUri ?? asset.uri);
    })();
    hostScript.catch(() => {
      hostScript = null;
    });
  }
  return hostScript;
}

export interface PluginWebViewHandle {
  /** Closes a dialog or steps back inside the plugin. False when there was nothing to undo. */
  goBack: () => Promise<boolean>;
  reload: () => void;
  /** A probe's own parts for a slot, extension point or component id. */
  describe: (kind: ForeignKind, id: string) => Promise<unknown[]>;
}

type State =
  | { kind: "loading" }
  | { kind: "ready" }
  | { kind: "offline" }
  | { kind: "error"; title: string; message: string };

/** The origin and path prefix of the server, like https://x.io and /termix. */
function serverParts(client: AccountClient) {
  const url = new URL(client.rootBase());
  return { origin: url.origin, basePath: url.pathname.replace(/\/+$/, "") };
}

export const PluginWebView = forwardRef<
  PluginWebViewHandle,
  {
    client: AccountClient;
    plugin: FramePlugin;
    view: FrameViewTarget;
    onShell: (call: ShellCall, args: unknown[]) => void;
    /**
     * view: a plugin screen that may show other plugins' parts. probe: runs
     * activate only, to list its parts. part: draws one part.
     */
    mode?: "view" | "probe" | "part";
    onReady?: () => void;
    onPartSize?: (size: { width: number; height: number }) => void;
  }
>(
  (
    { client, plugin, view, onShell, mode = "view", onReady, onPartSize },
    ref,
  ) => {
    const color = useThemeColor();
    const { appTheme } = useTheme();
    const confirm = useConfirm();
    const network = useNetworkState();
    const web = useRef<WebViewHandle>(null);
    const bridge = useRef<FrameBridge | null>(null);
    const backWaiters = useRef<((handled: boolean) => void)[]>([]);
    const describeWaiters = useRef(
      new Map<string, (items: unknown[]) => void>(),
    );
    const nextDescribe = useRef(1);
    const readyRef = useRef(onReady);
    readyRef.current = onReady;
    const sizeRef = useRef(onPartSize);
    sizeRef.current = onPartSize;
    const [script, setScript] = useState<string | null>(null);
    const [bundle, setBundle] = useState<FrameBundle | null>(null);
    const [state, setState] = useState<State>({ kind: "loading" });
    const [attempt, setAttempt] = useState(0);
    const offline = network.isConnected === false;
    const { origin, basePath } = useMemo(() => serverParts(client), [client]);
    const win = useWindowInfo();
    const insets = useSafeAreaInsets();
    // Only a plugin's own screen lays out around a fold, not a probe or a part.
    const fold = mode === "view" ? win.fold : null;
    const box = useRef<View>(null);
    const [rect, setRect] = useState<FrameRect | null>(null);

    const theme: FrameTheme = useMemo(
      () => ({ id: appTheme.base, mode: appTheme.base }),
      [appTheme.base],
    );
    const themeCss = useMemo(
      () => frameThemeCss(theme, appTheme.tokens),
      [theme, appTheme.tokens],
    );

    const send = useCallback((message: AppMessage) => {
      web.current?.injectJavaScript(
        `window.${PAGE_RECEIVER}&&window.${PAGE_RECEIVER}(${JSON.stringify(message)});true;`,
      );
    }, []);

    const misfit = fitMessage(plugin.fit, plugin.name);

    // Code and strings, through the account's client.
    useEffect(() => {
      let alive = true;
      setState({ kind: "loading" });
      setBundle(null);
      // A plugin made for another plugin API is never loaded.
      if (misfit) return;
      if (offline) {
        setState({ kind: "offline" });
        return;
      }
      Promise.all([loadHostScript(), loadFrameBundle(client, plugin)])
        .then(([host, loaded]) => {
          if (!alive) return;
          setScript(host);
          setBundle(loaded.bundle);
        })
        .catch((error) => {
          if (!alive) return;
          systemLogger.warn(`Plugin ${plugin.id} did not load`, {
            operation: "plugin_frame",
            error: String(error),
          });
          setState({
            kind: "error",
            title: t("pluginWebview.pluginWebView.canTLoad", {
              name: plugin.name,
            }),
            message: t("pluginWebview.pluginWebView.theServerDidNotSend"),
          });
        });
      return () => {
        alive = false;
      };
      // The view is set once; later changes go to the page as messages.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [client, plugin, attempt, offline]);

    // The HTML is built once per load so theme and view changes don't reload it.
    const html = useMemo(() => {
      if (!script || !bundle) return null;
      return buildFramePage({
        script,
        origin,
        boot: {
          summary: {
            id: plugin.id,
            name: plugin.name,
            version: "",
            enabled: true,
            state: "active",
            frontend: true,
            css: !!bundle.css,
            icon: plugin.icon,
            assetVersion: plugin.frame.assetVersion,
            contributes: plugin.frame.contributes,
          },
          code: bundle.code,
          css: bundle.css,
          locales: bundle.locales,
          view,
          theme,
          themeCss,
          basePath,
          foreign: mode === "view",
        },
      });
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [script, bundle]);

    useEffect(() => {
      if (state.kind === "ready") send({ t: "theme", theme, css: themeCss });
    }, [theme, themeCss, state.kind, send]);

    // Where the fold crosses the page. Only measured on screens that fold.
    const hasFold = fold !== null;
    const measure = useCallback(() => {
      if (!hasFold) return;
      box.current?.measureInWindow((x, y, w, h) =>
        setRect((prev) =>
          prev &&
          prev.x === x &&
          prev.y === y &&
          prev.width === w &&
          prev.height === h
            ? prev
            : { x, y, width: w, height: h },
        ),
      );
    }, [hasFold]);
    // A turn, a moved crease or a safe area changing sides can shift the page
    // without resizing it.
    useEffect(() => {
      if (!hasFold) return;
      const frame = requestAnimationFrame(measure);
      return () => cancelAnimationFrame(frame);
    }, [
      measure,
      hasFold,
      fold?.axis,
      fold?.start,
      fold?.end,
      win.width,
      win.height,
      insets.top,
      insets.left,
      insets.right,
    ]);
    // Anything else that moves it is caught here. Same place, no new render.
    const shown = state.kind === "ready";
    useEffect(() => {
      if (!hasFold || !shown) return;
      const timer = setInterval(measure, FOLD_REMEASURE_MS);
      return () => clearInterval(timer);
    }, [measure, hasFold, shown]);
    const pageFold = useMemo(() => frameFold(fold, rect), [fold, rect]);
    const sentFold = useRef<FrameFold | null>(null);
    useEffect(() => {
      // A new page starts without a fold.
      if (state.kind !== "ready") {
        sentFold.current = null;
        return;
      }
      if (sameFold(sentFold.current, pageFold)) return;
      sentFold.current = pageFold;
      send({ t: "fold", fold: pageFold });
    }, [pageFold, state.kind, send]);

    // A part's props and which room or item a tab shows live in the data.
    const viewData = JSON.stringify(view.data ?? null);
    useEffect(() => {
      if (state.kind === "ready") send({ t: "view", view });
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [view.view, view.hostId, viewData]);

    useEffect(() => {
      if (state.kind === "ready") readyRef.current?.();
    }, [state.kind]);

    const openLink = useCallback(
      async (url: string) => {
        if (!/^https?:/i.test(url)) return;
        const ok = await confirm({
          title: t("pluginWebview.pluginWebView.openThisLink"),
          description: url,
          confirmLabel: t("pluginWebview.pluginWebView.open"),
          destructive: false,
        });
        if (ok) void Linking.openURL(url);
      },
      [confirm],
    );

    // The bridge lives as long as the page; callbacks that change go through refs.
    const shellRef = useRef(onShell);
    const linkRef = useRef(openLink);
    useEffect(() => {
      shellRef.current = onShell;
      linkRef.current = openLink;
    }, [onShell, openLink]);

    const foreign = useForeignParts({
      client,
      consumerId: plugin.id,
      send,
      onShell: (call, args) => shellRef.current(call, args),
      View: PluginWebView as unknown as PartWebView,
    });

    useEffect(() => {
      if (!html) return;
      const next = new FrameBridge({
        client,
        pluginId: plugin.id,
        capabilities: plugin.capabilities,
        send,
        onShell: (call, args) => shellRef.current(call, args),
        onLink: (url) => void linkRef.current(url),
        onLoaded: () => setState({ kind: "ready" }),
        onFailed: (reason, message) => {
          systemLogger.warn(`Plugin ${plugin.id} failed: ${message}`, {
            operation: "plugin_frame",
          });
          setState(
            reason === "link"
              ? {
                  kind: "error",
                  title: t("pluginWebview.pluginWebView.needsANewerVersionOf"),
                  message: t(
                    "pluginWebview.pluginWebView.usesPartsOfTermixThis",
                    { name: plugin.name },
                  ),
                }
              : {
                  kind: "error",
                  title: t("pluginWebview.pluginWebView.didNotStart", {
                    name: plugin.name,
                  }),
                  message:
                    reason === "view"
                      ? t("pluginWebview.pluginWebView.thisScreenIsNotIn")
                      : t("pluginWebview.pluginWebView.thePluginHitAnError"),
                },
          );
        },
        onBackResult: (handled) => backWaiters.current[0]?.(handled),
        log: (level, message) =>
          systemLogger[
            level === "error" ? "error" : level === "warn" ? "warn" : "info"
          ](`[${plugin.id}] ${message}`, { operation: "plugin_frame" }),
      });
      bridge.current = next;
      return () => {
        next.dispose();
        if (bridge.current === next) bridge.current = null;
      };
    }, [html, client, plugin, send]);

    useImperativeHandle(ref, () => ({
      goBack: () =>
        new Promise<boolean>((resolve) => {
          if (state.kind !== "ready") {
            resolve(false);
            return;
          }
          const waiting = backWaiters.current;
          const finish = (handled: boolean) => {
            clearTimeout(timer);
            // A late answer must not go to the next step back.
            const at = waiting.indexOf(finish);
            if (at >= 0) waiting.splice(at, 1);
            resolve(handled);
          };
          const timer = setTimeout(() => finish(false), 400);
          waiting.push(finish);
          send({ t: "back" });
        }),
      reload: () => {
        if (state.kind === "ready") send({ t: "reload" });
        else setAttempt((n) => n + 1);
      },
      describe: (kind, id) =>
        new Promise<unknown[]>((resolve) => {
          if (state.kind !== "ready") {
            resolve([]);
            return;
          }
          const reqId = `d${nextDescribe.current++}`;
          describeWaiters.current.set(reqId, resolve);
          setTimeout(() => {
            if (describeWaiters.current.delete(reqId)) resolve([]);
          }, 5_000);
          send({ t: "foreign.describe", reqId, kind, id });
        }),
    }));

    const onMessage = (event: WebViewMessageEvent) => {
      // Messages only count from the page the app loaded.
      if (!sameOrigin(event.nativeEvent.url, origin)) return;
      const message = parsePageMessage(event.nativeEvent.data);
      if (!message) return;
      if (message.t === "foreign.parts") {
        const resolve = describeWaiters.current.get(message.reqId);
        describeWaiters.current.delete(message.reqId);
        resolve?.(Array.isArray(message.items) ? message.items : []);
        return;
      }
      if (message.t === "part.size") {
        if (
          typeof message.width === "number" &&
          typeof message.height === "number"
        ) {
          sizeRef.current?.({ width: message.width, height: message.height });
        }
        return;
      }
      // Only a plugin screen may place other plugins' parts.
      if (message.t === "foreign.call" || message.t === "foreign.emit") {
        if (mode === "view") foreign.handle(message);
        else if (message.t === "foreign.call") {
          send({ t: "foreign.reply", id: message.id, ok: false });
        }
        return;
      }
      bridge.current?.handle(message);
    };

    const onShouldStart = (request: ShouldStartLoadRequest) => {
      const url = request.url;
      if (url === "about:blank" || url === `${origin}/` || url === origin) {
        return true;
      }
      if (url.startsWith("blob:") || url.startsWith("data:")) return true;
      // Anything else would replace the plugin page.
      if (request.navigationType === "click") void openLink(url);
      return false;
    };

    if (misfit) {
      return (
        <EmptyState
          className="flex-1"
          icon={DownloadIcon}
          title={misfit.title}
          hint={misfit.hint}
        />
      );
    }

    if (state.kind === "offline") {
      return (
        <EmptyState
          className="flex-1"
          icon={CloudOfflineIcon}
          title={t("pluginWebview.pluginWebView.youReOffline")}
          hint={t("pluginWebview.pluginWebView.runsOnYourServerSo", {
            name: plugin.name,
          })}
          action={
            <Button size="sm" onPress={() => setAttempt((n) => n + 1)}>
              {t("pluginWebview.pluginWebView.tryAgain")}
            </Button>
          }
        />
      );
    }

    if (state.kind === "error") {
      return (
        <EmptyState
          className="flex-1"
          icon={AlertIcon}
          title={state.title}
          hint={state.message}
          action={
            <Button size="sm" onPress={() => setAttempt((n) => n + 1)}>
              {t("pluginWebview.pluginWebView.tryAgain")}
            </Button>
          }
        />
      );
    }

    return (
      <Surface
        ref={box}
        testID="plugin-box"
        className="flex-1"
        collapsable={false}
        onLayout={measure}
        // A real touch on the view, which the page can't fake: a few core
        // requests (revoking API keys) only go through right after one.
        onTouchStart={() => bridge.current?.noteTouch()}
      >
        {html ? (
          <WebView
            key={attempt}
            ref={web}
            source={{ html, baseUrl: `${origin}/` }}
            originWhitelist={[
              origin,
              `${origin}/*`,
              "about:*",
              "blob:*",
              "data:*",
            ]}
            onShouldStartLoadWithRequest={onShouldStart}
            onMessage={onMessage}
            javaScriptEnabled
            domStorageEnabled
            incognito
            cacheEnabled={false}
            sharedCookiesEnabled={false}
            thirdPartyCookiesEnabled={false}
            allowFileAccess={false}
            allowFileAccessFromFileURLs={false}
            allowUniversalAccessFromFileURLs={false}
            allowsLinkPreview={false}
            allowsBackForwardNavigationGestures={false}
            setSupportMultipleWindows={false}
            javaScriptCanOpenWindowsAutomatically={false}
            mediaPlaybackRequiresUserAction
            geolocationEnabled={false}
            mixedContentMode="never"
            webviewDebuggingEnabled={__DEV__}
            onContentProcessDidTerminate={() => setAttempt((n) => n + 1)}
            onRenderProcessGone={() => setAttempt((n) => n + 1)}
            style={webFill(color("content"))}
          />
        ) : null}
        {mode === "view" && state.kind === "ready" ? foreign.layer : null}
        {state.kind === "loading" ? (
          <Cover>
            <PluginIcon name={plugin.icon} size={24} color={color("fg-dim")} />
            <Text className="text-medium">{plugin.name}</Text>
            <Spinner color={color("fg-dim")} />
          </Cover>
        ) : null}
      </Surface>
    );
  },
);
PluginWebView.displayName = "PluginWebView";
