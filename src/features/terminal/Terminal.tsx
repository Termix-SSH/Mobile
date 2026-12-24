import {
  useRef,
  useEffect,
  useState,
  useCallback,
  useMemo,
  forwardRef,
} from "react";
import { View, useWindowDimensions } from "react-native";
import { Surface } from "@/ui";
import { showToast } from "@/utils/toast";
import { useTerminalCustomization } from "@/contexts/TerminalCustomizationContext";
import { MOBILE_DEFAULT_TERMINAL_CONFIG } from "@/constants/terminal-config";
import type { TerminalInputHandle } from "@/core/features/types";
import type { HostConnection, TransportKind } from "@/core/transport";
import { ConnectionLog } from "@/screens/sessions/shared/useConnectionLog";
import { useHostConnection } from "@/screens/sessions/shared/useHostConnection";
import { ConnectionError } from "@/screens/sessions/shared/ConnectionError";
import { useTheme } from "@/contexts/ThemeContext";
import { useClient } from "@/core/accounts";
import { useSessionAccountId } from "@/core/accounts/session";
import { useSessionRepositories } from "@/core/data/hooks";
import { onAppLocked } from "@/core/lock";
import { statusFromConnection } from "@/core/sessions/status";
import { ConnectingCover } from "./ConnectingCover";
import { ConnectionBanner } from "./ConnectionBanner";
import {
  MAX_FONT_SIZE,
  MIN_FONT_SIZE,
  resolveTerminalSettings,
} from "./settings";
import { TERMINAL_SHORTCUTS, nextFontSize } from "./shortcuts";
import { SuggestionStrip } from "./history/SuggestionStrip";
import { SearchBar } from "./SearchBar";
import { useTmuxWindows } from "./tmux/useTmuxWindows";
import { controlCode } from "./keys/dispatch";
import { useKeyLayout } from "./keys/useKeyLayout";
import { useKeyTarget } from "./keys/useKeyTarget";
import type { PromptWatcher } from "./password-prompt";
import { TerminalView, type TerminalViewApi } from "./TerminalView";
import {
  XtermTerminalView,
  type XtermTerminalApi,
} from "./xterm/XtermTerminalView";
import { XTERM_FALLBACK } from "./fallback";
import { TerminalSheets } from "./TerminalSheets";
import type { TerminalProps } from "./terminal-props";
import { useCommandHistory } from "./useCommandHistory";
import { useConnectionLogText } from "./useConnectionLogText";
import { useFirstConnect } from "./useFirstConnect";
import { usePasswordFill } from "./usePasswordFill";
import { useShellStartup, useStartupOnOutput } from "./useShellStartup";
import { useTerminalHandle } from "./useTerminalHandle";
import { useTerminalSearch } from "./useTerminalSearch";
import { t } from "@/i18n";

export type TerminalHandle = TerminalInputHandle;

// Native pipes outlive a JS reload, so ids carry a per runtime prefix.
const PIPE_RUN = Math.random().toString(36).slice(2, 8);
let pipeSeq = 0;

const TerminalComponent = forwardRef<TerminalHandle, TerminalProps>(
  (
    {
      host,
      hostConfig,
      type,
      origin,
      protocol,
      onUseServer,
      isVisible,
      onClose,
      onBackgroundColorChange,
      tabInstanceId,
      initialSessionId,
      onSessionIdChange,
      onTransportResolved,
      onTitle,
      onMenu,
      onShortcut,
      restored,
      resumeData,
      onStatus,
      onResumeData,
    },
    ref,
  ) => {
    // Null on This device, where the phone connects on its own.
    const client = useClient(useSessionAccountId());
    const repos = useSessionRepositories();
    const { appTheme } = useTheme();
    const { fontScale } = useWindowDimensions();
    const { config, updateConfig } = useTerminalCustomization();
    const nativeRef = useRef<TerminalViewApi>(null);
    const xtermRef = useRef<XtermTerminalApi>(null);
    const connRef = useRef<HostConnection | null>(null);
    const sizeRef = useRef<{ cols: number; rows: number } | null>(null);
    const connectedOnce = useRef(false);
    const transportRef = useRef<TransportKind | null>(null);

    const settings = useMemo(
      () =>
        resolveTerminalSettings(
          { ...MOBILE_DEFAULT_TERMINAL_CONFIG, ...config },
          hostConfig.terminalConfig,
          appTheme,
          fontScale,
        ),
      [config, hostConfig.terminalConfig, appTheme, fontScale],
    );

    // The terminal keeps its own keyboard, so the app lock has to ask it to let go.
    useEffect(() => onAppLocked(() => nativeRef.current?.blur()), []);

    useEffect(() => {
      onBackgroundColorChange?.(settings.colors.background);
    }, [settings.colors.background, onBackgroundColorChange]);

    const useShellTitle = hostConfig.terminalConfig?.useSSHTitle === true;
    useEffect(() => {
      if (!useShellTitle) onTitle?.(null);
    }, [useShellTitle, onTitle]);
    const historyOn = hostConfig.terminalConfig?.enableCommandHistory !== false;
    // Password and sudo prompts, told apart from the command line.
    const watcherRef = useRef<PromptWatcher | null>(null);
    const fillOn = hostConfig.terminalConfig?.passwordPromptAutoFill !== false;
    const { hostRef, tracker, history, suggestionsOn, sendInput } =
      useCommandHistory({
        host,
        historyOn,
        suggest: !!config.commandSuggestions,
        repos,
        connRef,
        watcherRef,
      });
    const passwordFill = usePasswordFill({
      watcherRef,
      hostRef,
      fillOn,
      lastCommand: () => tracker.lastSubmitted(),
      repos,
      connRef,
    });

    const connectedBefore = useRef(false);
    const startup = useShellStartup({
      host,
      hostConfig,
      config,
      repos,
      hostRef,
      connRef,
      transportRef,
      xtermRef,
      nativeRef,
      resumeData,
      onResumeData,
      restored,
    });
    const { handlePostConnectionSetup, tmuxSessionRef, offerRelaySessions } =
      startup;

    // One pipe for the tab's life: reconnects and new views attach to it again.
    const [pipeId] = useState(() => `term-${PIPE_RUN}-${++pipeSeq}`);

    const {
      conn,
      state,
      log,
      pending,
      pendingHeld,
      agentQuestions,
      switchTo,
      switchOrigin,
    } = useHostConnection(host, hostConfig, {
      type,
      origin,
      protocol,
      onUseServer,
      tabInstanceId,
      initialSessionId,
      restored,
      pipeId: XTERM_FALLBACK ? undefined : pipeId,
      onSessionIdChange,
      onTransportResolved: (kind) => {
        transportRef.current = kind;
        onTransportResolved?.(kind);
      },
      onConnected: ({ fromBackground, isReattach }) => {
        const firstTime = !connectedBefore.current;
        connectedBefore.current = true;
        // RelayShell clears before the server replays a reattached screen.
        if (XTERM_FALLBACK) {
          xtermRef.current?.notifyConnected(fromBackground, isReattach);
        }
        if (!firstTime) return;
        if (client) {
          client.api.homepage
            .logActivity("terminal", hostConfig.id, hostConfig.name)
            .catch(() => {});
        } else {
          repos.recentActivity
            .add({ kind: "terminal", title: hostConfig.name })
            .catch(() => {});
        }
      },
      onData: (data) => {
        watcherRef.current?.feed(data);
        if (XTERM_FALLBACK) xtermRef.current?.write(data);
        else nativeRef.current?.write(data);
      },
      onPostConnectionSetup: (info) => handlePostConnectionSetup(info),
      onTmuxSessions: offerRelaySessions,
      onDisconnected: (hostName) => {
        // The shell ended on purpose (exit, or the server ended it).
        showToast.warning(t("terminal.disconnectedFrom", { hostName }));
        onClose?.();
      },
    });
    connRef.current = conn;

    const onStatusRef = useRef(onStatus);
    onStatusRef.current = onStatus;
    useEffect(() => {
      onStatusRef.current?.(statusFromConnection(state));
    }, [state]);

    const isConnecting = state.status === "connecting";
    const isConnected = state.status === "connected";
    const hasReceivedData = isConnected && state.hasData;
    const isDialogOpen = state.status === "prompt";

    useStartupOnOutput(hasReceivedData, startup);
    const failed = state.status === "failed" ? state : null;

    // Once the shell showed output, the view stays up through reconnects.
    const [everHadData, setEverHadData] = useState(false);
    useEffect(() => {
      if (hasReceivedData) setEverHadData(true);
    }, [hasReceivedData]);
    const showView = hasReceivedData || everHadData;

    const connectionLog = useConnectionLogText({
      connRef,
      transportRef,
      hostConfig,
    });
    const { openLog } = connectionLog;

    // A new connection gets a fresh terminal view.
    const [viewKey, setViewKey] = useState(0);
    const firstConn = useRef(true);
    useEffect(() => {
      if (firstConn.current) {
        firstConn.current = false;
        return;
      }
      connectedOnce.current = false;
      sizeRef.current = null;
      setEverHadData(false);
      connectedBefore.current = false;
      setViewKey((k) => k + 1);
    }, [conn]);

    // Drop the keyboard so it never covers a prompt like the host key check.
    const prompting = state.status === "prompt" || agentQuestions.length > 0;
    useEffect(() => {
      if (prompting && isVisible) nativeRef.current?.blur();
    }, [prompting, isVisible]);

    const handleResize = useFirstConnect({
      connRef,
      sizeRef,
      connectedOnce,
      restored,
      isVisible,
    });

    const handleFontSize = useCallback(
      (size: number) => {
        // The view reports the drawn size; keep the base size the user picked.
        const base = Math.round((size / Math.max(1, fontScale)) * 2) / 2;
        if (base !== settings.fontSize)
          updateConfig({ fontSize: base }).catch(() => {});
      },
      [fontScale, settings.fontSize, updateConfig],
    );

    const {
      searchOpen,
      setSearchOpen,
      searchResult,
      setSearchResult,
      closeSearch,
    } = useTerminalSearch(nativeRef);
    const { layout: keyLayout } = useKeyLayout(host);
    const tmuxPrefix = controlCode(keyLayout.tmuxPrefix || "b");
    const windows = useTmuxWindows({
      connRef,
      transportRef,
      tmuxSessionRef,
      tmuxPrefix,
    });
    const { openTmuxWindows } = windows;
    const handleShortcut = useCallback(
      (id: string) => {
        if (!TERMINAL_SHORTCUTS.has(id)) {
          onShortcut?.(id);
          return;
        }
        if (id === "find") {
          setSearchOpen(true);
          return;
        }
        const size = nextFontSize(settings.fontSize, id, {
          min: MIN_FONT_SIZE,
          max: MAX_FONT_SIZE,
          reset: MOBILE_DEFAULT_TERMINAL_CONFIG.fontSize ?? 14,
        });
        if (size !== settings.fontSize)
          updateConfig({ fontSize: size }).catch(() => {});
      },
      [onShortcut, settings.fontSize, updateConfig],
    );

    const { keyTarget, handleModifiers } = useKeyTarget(nativeRef);

    const openSearch = useCallback(() => setSearchOpen(true), [setSearchOpen]);
    useTerminalHandle(ref, {
      connRef,
      nativeRef,
      xtermRef,
      sendInput,
      keyTarget,
      isDialogOpen,
      openTmuxWindows,
      openLog,
      openSearch,
    });

    const { background, foreground: ink } = settings.colors;

    // Every wrapper around the native terminal stays a real view. If Fabric flattens one
    // (a plain view turning opacity back to 1), the terminal is moved to another parent:
    // iOS drops its keyboard and the view can come back blank. Sessions places and hides
    // the tab, so nothing here changes with isVisible.
    return (
      <Surface collapsable={false} color={background} className="flex-1">
        <Surface collapsable={false} color={background} className="flex-1">
          <Surface
            collapsable={false}
            color={background}
            className="flex-1"
            pointerEvents={isDialogOpen ? "none" : "auto"}
          >
            {XTERM_FALLBACK ? (
              <XtermTerminalView
                key={`xterm-${hostConfig.id}-${viewKey}`}
                ref={xtermRef}
                config={{
                  ...MOBILE_DEFAULT_TERMINAL_CONFIG,
                  ...config,
                  ...hostConfig.terminalConfig,
                }}
                colors={settings.colors}
                fontFamily={settings.fontFamily}
                fontSize={settings.fontSize}
                hasData={hasReceivedData}
                onReady={handleResize}
                onResize={handleResize}
                onInput={(data) => connRef.current?.sendInput(data)}
                onFailure={(message) => {
                  showToast.error(message);
                  onClose?.();
                }}
              />
            ) : (
              <View
                collapsable={false}
                style={{ flex: 1, opacity: showView ? 1 : 0 }}
              >
                <TerminalView
                  key={`native-${hostConfig.id}-${viewKey}`}
                  ref={nativeRef}
                  settings={settings}
                  pipeId={pipeId}
                  onInput={sendInput}
                  onResize={handleResize}
                  onModifiers={handleModifiers}
                  onFontSize={handleFontSize}
                  showScrollButton={isVisible && isConnected && !isDialogOpen}
                  watchPrompt={isConnected && (fillOn || historyOn)}
                  visible={isVisible}
                  onPromptLine={(line) => watcherRef.current?.line(line)}
                  onSearch={setSearchResult}
                  onTitle={useShellTitle ? onTitle : undefined}
                  onMenu={onMenu}
                  onShortcut={handleShortcut}
                />
                {searchOpen && isVisible ? (
                  <SearchBar
                    result={searchResult}
                    onSearch={(query, options) => {
                      if (query) nativeRef.current?.search(query, options);
                      else {
                        nativeRef.current?.clearSearch();
                        setSearchResult({ total: 0, index: -1 });
                      }
                    }}
                    onStep={(forward) =>
                      forward
                        ? nativeRef.current?.searchNext()
                        : nativeRef.current?.searchPrevious()
                    }
                    onClose={closeSearch}
                  />
                ) : null}
                {suggestionsOn && isVisible && isConnected ? (
                  <SuggestionStrip
                    tracker={tracker}
                    history={history}
                    onPick={(rest) => sendInput(rest)}
                  />
                ) : null}
              </View>
            )}
          </Surface>

          {/* Spinner shown until terminal has rendered its first output */}
          {!showView && !failed && (
            <ConnectingCover
              state={state}
              name={hostConfig.name}
              address={hostConfig.ip}
              background={background}
              ink={ink}
            />
          )}

          {failed ? (
            <View
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                zIndex: 130,
              }}
            >
              <ConnectionError
                failure={failed.failure}
                switchTo={switchTo}
                onRetry={() => void conn.retry()}
                onSwitch={switchOrigin}
                onClose={onClose}
              />
            </View>
          ) : showView ? (
            <ConnectionBanner
              state={state}
              pending={pending}
              pendingHeld={pendingHeld}
              onReconnectNow={() => conn.reconnectNow()}
              onSend={() => conn.flushInput()}
              onDiscard={() => conn.discardInput()}
            />
          ) : (
            // The log is kept after connecting, for Connection log in the tab menu.
            <ConnectionLog
              entries={log}
              isConnecting={isConnecting}
              isConnected={isConnected}
              hasConnectionError={false}
            />
          )}
        </Surface>

        <TerminalSheets
          hostConfig={hostConfig}
          isVisible={isVisible}
          conn={conn}
          state={state}
          connRef={connRef}
          startup={startup}
          windows={windows}
          tmuxPrefix={tmuxPrefix}
          passwordFill={passwordFill}
          connectionLog={connectionLog}
          agentQuestion={agentQuestions[0] ?? null}
        />
      </Surface>
    );
  },
);

TerminalComponent.displayName = "Terminal";

export { TerminalComponent as Terminal };
export default TerminalComponent;
