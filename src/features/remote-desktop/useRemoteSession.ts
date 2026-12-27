import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PixelRatio } from "react-native";
import { TOOL_ROW_HEIGHT } from "@/ui";
import type { WebViewHandle } from "@/ui/web-view";
import { useSessionClient } from "@/core/accounts/session";
import type { SessionTabStatus } from "@/core/features/types";
import { sessionLifecycle } from "@/core/sessions/lifecycle";
import type { SSHHost } from "@/types";
import { t as tr } from "@/i18n";
import { loadGuacamoleAssets } from "./loadGuacamoleAssets";
import { afterAuthFailure, rdpLogin, type RdpCredentials } from "./rdp-login";
import { buildRemoteDesktopPage } from "./remote-page";
import type { RemoteDesktopProtocol } from "./RemoteDesktop";
import {
  resolveRemoteDesktopSize,
  type RemoteDesktopSize,
} from "./remoteDesktopSize";
import { shouldAutoReconnect } from "./resume";
import { needsSocketBridge, SocketBridge } from "./tunnel-bridge";

export type ConnectionState =
  | "awaiting-credentials"
  | "idle"
  | "connecting"
  | "connected"
  | "disconnected"
  | "failed";

/** The remote session: its login, its page, and what to do when it drops. */
export function useRemoteSession({
  host,
  protocol,
  onStatus,
  pageColor,
  webViewRef,
  availableSizeRef,
}: {
  host: SSHHost;
  protocol?: RemoteDesktopProtocol;
  onStatus?: (status: SessionTabStatus) => void;
  pageColor: string;
  webViewRef: React.RefObject<WebViewHandle | null>;
  /** The measured size of the view, once laid out. */
  availableSizeRef: React.RefObject<{ w: number; h: number } | null>;
}) {
  const client = useSessionClient();

  // Stores the resolved initial size once connect() runs
  const initialSizeRef = useRef<RemoteDesktopSize>({
    width: 1280,
    height: 720,
  });

  // Behind a client certificate or proxy the socket goes through the app.
  const bridged = needsSocketBridge(client);
  const bridgeRef = useRef<SocketBridge | null>(null);
  if (bridged && !bridgeRef.current) {
    bridgeRef.current = new SocketBridge(client, (event) =>
      webViewRef.current?.injectJavaScript(
        `window.__termixWs && window.__termixWs(${JSON.stringify(event)}); true;`,
      ),
    );
  }
  useEffect(() => () => bridgeRef.current?.closeAll(), []);

  const [connectionState, setConnectionState] =
    useState<ConnectionState>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [webSocketUrl, setWebSocketUrl] = useState<string | null>(null);
  const [webViewKey, setWebViewKey] = useState(0);

  const [zoomLevel, setZoomLevel] = useState(1.0);

  const resolvedProtocol = protocol ?? host.connectionType ?? "rdp";
  const login = rdpLogin(host, resolvedProtocol);
  const cancelPrompt = () => setConnectionState("disconnected");

  // Only the newest try counts, an older one may still answer.
  const run = useRef(0);
  const connect = useCallback(
    async (credentials?: RdpCredentials) => {
      const id = ++run.current;
      setWebSocketUrl(null);
      setErrorMessage(null);
      if (login.prompt && !credentials) {
        setConnectionState("awaiting-credentials");
        return;
      }
      try {
        setConnectionState("connecting");
        setErrorMessage(null);
        const { token } =
          await client.api.remoteDesktop.getGuacamoleTokenFromHost(
            Number(host.id),
            protocol,
            credentials,
          );
        if (id !== run.current) return;
        // Use measured layout size; fall back to ref if layout fired already
        const measured = availableSizeRef.current;
        const size = resolveRemoteDesktopSize(
          host.guacamoleConfig,
          measured?.w ?? 1280,
          measured ? Math.max(1, measured.h - TOOL_ROW_HEIGHT) : 720,
          resolvedProtocol === "rdp" ? PixelRatio.get() : 1,
        );
        initialSizeRef.current = size;
        setWebSocketUrl(
          client.remoteDesktopWebSocketUrl(
            token,
            size.width,
            size.height,
            size.dpi,
          ),
        );
      } catch (error) {
        if (id !== run.current) return;
        setConnectionState("failed");
        setErrorMessage(
          error instanceof Error
            ? error.message
            : tr("remoteDesktop.failedToStartRemoteSession"),
        );
      }
    },
    [
      host.id,
      host.guacamoleConfig,
      resolvedProtocol,
      protocol,
      login.prompt,
      login.domain,
    ],
  );

  useEffect(() => {
    connect();
  }, [connect, webViewKey]);

  // Coming back to the app: a socket that died while away gets a new session
  // instead of a frozen screen (issue #104).
  const [autoReconnecting, setAutoReconnecting] = useState(false);
  const autoAttempts = useRef(0);
  const resumedAt = useRef(0);
  const connectionStateRef = useRef(connectionState);
  useEffect(() => {
    connectionStateRef.current = connectionState;
  }, [connectionState]);

  const reconnectRef = useRef<() => void>(() => {});
  // This socket got as far as connected, so losing it is a drop.
  const wasLive = useRef(false);
  const handleLost = useCallback((reason: "stale" | "lost") => {
    if (!wasLive.current) return;
    wasLive.current = false;
    const ok = shouldAutoReconnect({
      reason,
      attempts: autoAttempts.current,
      away: !sessionLifecycle.isActive,
      sinceResumeMs: Date.now() - resumedAt.current,
    });
    if (!ok) {
      setAutoReconnecting(false);
      if (reason === "lost") setConnectionState("disconnected");
      return;
    }
    autoAttempts.current += 1;
    setAutoReconnecting(true);
    reconnectRef.current();
  }, []);

  const handleMessage = useCallback(
    (event: any) => {
      try {
        const payload = JSON.parse(event.nativeEvent.data);
        if (bridgeRef.current?.handle(payload)) return;
        if (payload.type === "state") {
          if (payload.state === "connected") {
            wasLive.current = true;
            autoAttempts.current = 0;
            setAutoReconnecting(false);
            setConnectionState("connected");
            setErrorMessage(null);
          } else if (payload.state === "disconnected") {
            setConnectionState((s) =>
              s === "connecting" ? s : "disconnected",
            );
          }
        } else if (payload.type === "lost" || payload.type === "stale") {
          handleLost(payload.type);
        } else if (payload.type === "error") {
          const next = afterAuthFailure(resolvedProtocol, login.prompt, {
            code: payload.code,
            message: payload.message,
          });
          if (next === "prompt") {
            wasLive.current = false;
            setWebSocketUrl(null);
            setErrorMessage(tr("remoteDesktop.thatLoginWasRefusedTry"));
            setConnectionState("awaiting-credentials");
            return;
          }
          setConnectionState("failed");
          setErrorMessage(
            next === "saved-login"
              ? tr("remoteDesktop.theRemoteRefusedTheSaved")
              : payload.message || tr("remoteDesktop.remoteSessionFailed"),
          );
        } else if (payload.type === "zoomChange") {
          setZoomLevel(payload.zoom);
        }
      } catch {
        setConnectionState("failed");
        setErrorMessage(tr("remoteDesktop.remoteSessionReturnedAnInvalid"));
      }
    },
    [handleLost, resolvedProtocol, login.prompt],
  );

  const [guacamoleJs, setGuacamoleJs] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadGuacamoleAssets()
      .then((js) => {
        if (!cancelled) setGuacamoleJs(js);
      })
      .catch(() => {
        if (cancelled) return;
        setConnectionState("failed");
        setErrorMessage(tr("remoteDesktop.failedToLoadTheRemote"));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const htmlContent = useMemo(() => {
    if (!webSocketUrl || !guacamoleJs) return "";
    return buildRemoteDesktopPage({
      guacamoleJs,
      pageColor,
      bridged,
      wsUrl: webSocketUrl,
      size: initialSizeRef.current,
    });
  }, [webSocketUrl, guacamoleJs, bridged]);

  const reconnect = useCallback(() => {
    bridgeRef.current?.closeAll();
    setWebSocketUrl(null);
    setZoomLevel(1.0);
    setWebViewKey((k) => k + 1);
  }, []);
  useEffect(() => {
    reconnectRef.current = reconnect;
  }, [reconnect]);

  useEffect(() => {
    const check = () => {
      if (connectionStateRef.current !== "connected") return;
      webViewRef.current?.injectJavaScript(
        "window.termixAlive && window.termixAlive(); true;",
      );
    };
    return sessionLifecycle.register({
      notifyForegrounded: () => {
        resumedAt.current = Date.now();
        check();
      },
      notifyNetworkChanged: (info) => {
        if (info.connected && info.changed) {
          resumedAt.current = Date.now();
          check();
        }
      },
    });
  }, []);

  const onStatusRef = useRef(onStatus);
  useEffect(() => {
    onStatusRef.current = onStatus;
  }, [onStatus]);
  useEffect(() => {
    const report = onStatusRef.current;
    if (!report) return;
    const trying =
      connectionState === "connecting" || connectionState === "idle";
    if (autoReconnecting && trying) {
      report({
        state: "reconnecting",
        reason: tr("remoteDesktop.theRemoteDesktopDropped"),
      });
      return;
    }
    switch (connectionState) {
      case "connected":
        report({ state: "connected" });
        break;
      case "failed":
        report({ state: "failed", reason: errorMessage ?? undefined });
        break;
      case "disconnected":
        report({ state: "closed" });
        break;
      default:
        report({ state: "connecting" });
    }
  }, [connectionState, autoReconnecting, errorMessage]);

  const fail = useCallback((message: string) => {
    setConnectionState("failed");
    setErrorMessage(message);
  }, []);

  return {
    connectionState,
    errorMessage,
    login,
    resolvedProtocol,
    connect,
    cancelPrompt,
    reconnect,
    fail,
    handleMessage,
    htmlContent,
    webViewKey,
    zoomLevel,
    setZoomLevel,
  };
}
