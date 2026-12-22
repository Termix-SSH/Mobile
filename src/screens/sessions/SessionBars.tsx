import { View } from "react-native";
import type { TerminalSession } from "@/contexts/TerminalSessionsContext";
import { SessionAccountProvider } from "@/core/accounts/session";
import { LOCAL_ACCOUNT_ID } from "@/core/accounts/types";
import { features } from "@/core/features";
import type { TerminalHandle } from "@/features/terminal/Terminal";
import { Surface, TOOL_ROW_HEIGHT } from "@/ui";
import TabBar from "./navigation/TabBar";
import type { SessionBarsLayout } from "./session-bars";
import type { TabRefs } from "./useTabRefs";

// Stands in until a new tab's ref exists
export const NO_TERMINAL: React.RefObject<TerminalHandle | null> = {
  current: null,
};

/**
 * What sits under the tabs: the active tab's key row or keys panel, and the
 * tab bar on top of them.
 */
export function SessionBars({
  layout,
  tabRefs,
  activeSession,
  activeSessionId,
  activeIsTerminal,
  isCustomKeyboardVisible,
  keyboardHidden,
  keyboardIntentionallyHiddenRef,
  rdpKeyboardOpen,
  tabBar,
  onKeyCommand,
}: {
  layout: SessionBarsLayout;
  tabRefs: TabRefs;
  activeSession: TerminalSession | undefined;
  activeSessionId: string | null;
  activeIsTerminal: boolean;
  isCustomKeyboardVisible: boolean;
  keyboardHidden: boolean;
  keyboardIntentionallyHiddenRef: React.RefObject<boolean>;
  /** A tab with its own keyboard has it up, so the tab bar steps aside. */
  rdpKeyboardOpen: boolean;
  tabBar: Omit<React.ComponentProps<typeof TabBar>, "activeSessionType">;
  onKeyCommand: (id: string) => void;
}) {
  // The active tab's own key row and keys panel.
  const chrome = activeSession
    ? features.sessionTab(activeSession.type)?.inputChrome
    : undefined;
  const KeyRowBar = chrome?.keyRow;
  const BottomToolbar = chrome?.keyPanel;
  const sessionCount = tabBar.sessions.length;
  const terminalRef = () =>
    (activeSessionId && tabRefs.current[activeSessionId]) || NO_TERMINAL;

  return (
    <>
      {sessionCount > 0 &&
        activeIsTerminal &&
        KeyRowBar &&
        !isCustomKeyboardVisible && (
          <View
            style={{
              position: "absolute",
              bottom:
                layout.keyRowBottom ??
                (layout.barsOnKeyboard ? layout.barsKeyboardHeight : 0),
              left: 0,
              right: 0,
              height: layout.barsOnKeyboard
                ? layout.barHeight
                : layout.barHeightExtended,
              zIndex: 1003,
              overflow: "visible",
              justifyContent: "center",
            }}
          >
            <SessionAccountProvider
              accountId={activeSession?.accountId ?? LOCAL_ACCOUNT_ID}
            >
              <KeyRowBar
                terminalRef={terminalRef()}
                host={activeSession?.host}
                isVisible={true}
                isKeyboardIntentionallyHidden={!layout.barsOnKeyboard}
                bottomInset={layout.barBottomInset}
                onCommand={onKeyCommand}
              />
            </SessionAccountProvider>
          </View>
        )}

      {sessionCount > 0 &&
        features.sessionHas(activeSession?.type, "keyboard-cover") &&
        isCustomKeyboardVisible && (
          <Surface
            className="absolute inset-x-0 bottom-0"
            style={{ height: layout.effectiveKeyboardHeight, zIndex: 1002 }}
          />
        )}

      <View
        style={{
          position: "absolute",
          bottom: layout.tabBarBottom,
          left: 0,
          right: 0,
          height: TOOL_ROW_HEIGHT,
          zIndex: 1004,
          display: rdpKeyboardOpen ? "none" : "flex",
        }}
      >
        <TabBar {...tabBar} activeSessionType={activeSession?.type} />
      </View>

      {activeSession &&
        BottomToolbar &&
        isCustomKeyboardVisible &&
        activeIsTerminal && (
          <Surface
            pointerEvents="box-none"
            className="absolute inset-x-0 bottom-0"
            style={{ zIndex: 1002 }}
          >
            <SessionAccountProvider accountId={activeSession.accountId}>
              <BottomToolbar
                terminalRef={terminalRef()}
                isVisible={isCustomKeyboardVisible}
                keyboardHeight={layout.customKeyboardHeight}
                barHeight={layout.customTabHeight}
                isKeyboardIntentionallyHidden={keyboardHidden}
                hostId={activeSession?.host?.id}
                host={activeSession?.host}
                onCommand={onKeyCommand}
              />
            </SessionAccountProvider>
          </Surface>
        )}
    </>
  );
}
