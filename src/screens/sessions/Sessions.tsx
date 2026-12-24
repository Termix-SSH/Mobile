import React, { useState, useRef } from "react";
import { View, Keyboard, Platform } from "react-native";
import { useThemeColor } from "@/contexts/ThemeContext";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { usePathname, useRouter } from "expo-router";
import {
  type TerminalSession,
  useTerminalSessions,
} from "@/contexts/TerminalSessionsContext";
import { SessionAccountProvider } from "@/core/accounts/session";
import { LOCAL_ACCOUNT_ID } from "@/core/accounts/types";
import { useKeyboard } from "@/contexts/KeyboardContext";
import { features, useRegistryVersion } from "@/core/features";
import { MissingTab } from "@/screens/sessions/MissingTab";
import { SideList } from "@/screens/sessions/SideList";
import { sessionStatus } from "@/core/sessions/status";
import { ConnectionsPanel } from "@/screens/sessions/ConnectionsPanel";
import { Screen } from "@/components/Screen";
import { Surface, TOOL_ROW_HEIGHT } from "@/ui";
import { useRaiseToasts } from "@/ui/toast-floor";
import { useBottomInset, useSideInsets } from "@/ui/bottom-inset";
import { SessionMenu } from "@/screens/sessions/SessionMenu";
import { shellLayout } from "@/screens/shell/layout";
import { MainScreen } from "@/screens/shell/MainScreen";
import { updateSidebar, useSidebar } from "@/screens/shell/store";
import { HiddenKeyboardInput } from "@/screens/sessions/HiddenKeyboardInput";
import { sessionBars } from "@/screens/sessions/session-bars";
import { NO_TERMINAL, SessionBars } from "@/screens/sessions/SessionBars";
import { SessionStage } from "@/screens/sessions/SessionStage";
import { StageOverlay } from "@/screens/sessions/StageOverlay";
import { TabSwipeEdge } from "@/screens/sessions/TabSwipeEdge";
import { useCompanions } from "@/screens/sessions/useCompanions";
import { useKeyboardFocus } from "@/screens/sessions/useKeyboardFocus";
import {
  HIDDEN_INPUT,
  useSessionKeyboard,
} from "@/screens/sessions/useSessionKeyboard";
import { useSideList } from "@/screens/sessions/useSideList";
import { useSplitView } from "@/screens/sessions/useSplitView";
import { useTabActions } from "@/screens/sessions/useTabActions";
import { useTabRefs } from "@/screens/sessions/useTabRefs";
import { useTerminalInput } from "@/screens/sessions/useTerminalInput";
import type {
  SessionMenuContext,
  SessionMenuItemDef,
} from "@/core/features/types";
import { useWindowInfo } from "@/utils/window-class";
import { t } from "@/i18n";

export default function Sessions() {
  const insets = useSafeAreaInsets();
  const color = useThemeColor();
  const side = useSideInsets();
  const bottomInset = useBottomInset();
  // Tabs swap to a note when their plugin is turned off, and back.
  useRegistryVersion();
  const router = useRouter();
  const win = useWindowInfo();
  const { height, isLandscape } = win;
  const isIPad = Platform.OS === "ios" && Platform.isPad;
  const {
    sessions,
    activeSessionId,
    addSession,
    backgroundTabRecords,
    setActiveSession,
    removeSession,
    setBackendSessionId,
    setSessionTransport,
    renameSession,
    setShellTitle,
    setResumeData,
    moveSession,
    duplicateSession,
    closeAllSessions,
    isCustomKeyboardVisible,
    toggleCustomKeyboard,
    lastKeyboardHeight,
    setLastKeyboardHeight,
    keyboardIntentionallyHiddenRef,
    setKeyboardIntentionallyHidden,
  } = useTerminalSessions();
  const sidebar = useSidebar();
  const layout = shellLayout(win, sidebar.hidden);
  const fold = win.fold;

  // Where this screen sits in the window, to line things up with a fold.
  const rootRef = useRef<View>(null);
  const [rootFrame, setRootFrame] = useState<{
    y: number;
    height: number;
  } | null>(null);
  const measureRoot = () =>
    rootRef.current?.measureInWindow((_x, y, _w, h) =>
      setRootFrame((prev) =>
        prev && prev.y === y && prev.height === h ? prev : { y, height: h },
      ),
    );

  const [showConnectionsPanel, setShowConnectionsPanel] = useState(false);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [featureView, setFeatureView] = useState<{
    item: SessionMenuItemDef;
    ctx: SessionMenuContext;
  } | null>(null);
  const { keyboardHeight, isKeyboardVisible } = useKeyboard();
  const { tabRefs, refFor } = useTabRefs(sessions);
  const [terminalBackgroundColors, setTerminalBackgroundColors] = useState<
    Record<string, string>
  >({});

  const activeSession = sessions.find(
    (session) => session.id === activeSessionId,
  );
  const activeIsTerminal = features.sessionHas(
    activeSession?.type,
    "terminal-input",
  );

  const keys = useSessionKeyboard({
    tabRefs,
    activeSessionId,
    activeSessionType: activeSession?.type,
    activeIsTerminal,
    keyboardHeight,
    isKeyboardVisible,
    isCustomKeyboardVisible,
    toggleCustomKeyboard,
    keyboardIntentionallyHiddenRef,
    setKeyboardIntentionallyHidden,
  });
  const { keyboard, systemKeyboardUp } = keys;
  const input = useTerminalInput({
    tabRefs,
    activeSessionId,
    activeIsTerminal,
    isCustomKeyboardVisible,
    keyboard,
  });

  // Folded like a laptop: distances from the bottom of this screen to each side of the crease.
  const laptopFold =
    layout.laptop && fold && rootFrame
      ? {
          above: rootFrame.y + rootFrame.height - fold.start,
          below: rootFrame.y + rootFrame.height - fold.end,
        }
      : null;
  const bars = sessionBars({
    height,
    isLandscape,
    isShort: win.isShort,
    isIPad,
    lastKeyboardHeight,
    keyboardHeight,
    systemKeyboardUp,
    keyboardComing: keys.keyboardComing,
    isCustomKeyboardVisible,
    laptopFold,
    bottomInset,
    activeIsTerminal,
  });

  // Messages would cover the tab bar and its Back button.
  const barsShown =
    usePathname() === "/sessions" &&
    sessions.length > 0 &&
    !keys.isRdpKeyboardOpen;
  const underRoot = rootFrame ? height - rootFrame.y - rootFrame.height : 0;
  useRaiseToasts(
    barsShown
      ? Math.max(0, underRoot) + bars.tabBarBottom + TOOL_ROW_HEIGHT
      : 0,
  );

  // Panels beside a tab (tablets), by session id.
  const isTablet = win.canSplit;
  const companions = useCompanions({ sessions, isTablet, addSession });
  const { companionFor, companionsOf, toggleCompanion } = companions;
  const split = useSplitView({
    sessionIds: sessions.map((s) => s.id),
    activeSessionId,
    canSplit: win.canSplit,
  });
  const { partnerId, setSplitWith } = split;
  const splitOk = split.canSplit;

  useKeyboardFocus({
    tabRefs,
    keys,
    sessionCount: sessions.length,
    sessions,
    activeSessionId,
    activeSessionType: activeSession?.type,
    activeIsTerminal,
    isCustomKeyboardVisible,
    showConnectionsPanel,
    setShowConnectionsPanel,
    keyboardHeight,
    isKeyboardVisible,
    setLastKeyboardHeight,
    keyboardIntentionallyHiddenRef,
    setKeyboardIntentionallyHidden,
    windowWidth: win.width,
    windowHeight: win.height,
    customKeyboardHeight: bars.customKeyboardHeight,
  });

  const {
    handleTabPress,
    handleShortcut,
    stepTab,
    handleTabClose,
    closeConnectionsPanel,
    handleAddSession,
    handleToggleKeyboard,
  } = useTabActions({
    tabRefs,
    keys,
    sessions,
    activeSessionId,
    activeSessionType: activeSession?.type,
    activeIsTerminal,
    isCustomKeyboardVisible,
    toggleCustomKeyboard,
    setActiveSession,
    removeSession,
    duplicateSession,
    setSplitWith,
    setKeyboardIntentionallyHidden,
    setShowConnectionsPanel,
    navigateToHosts: () => router.navigate("/hosts" as any),
    laptopNow: !!laptopFold,
  });

  const {
    sideList,
    setSideList,
    openSideList,
    closeSideList,
    handleKeyCommand,
  } = useSideList({ tabRefs, keys, setMenuFor });

  const activeTerminalBgColor =
    activeIsTerminal && activeSessionId
      ? terminalBackgroundColors[activeSessionId]
      : undefined;

  const renderSession = (session: TerminalSession) => {
    const Tab = features.sessionTab(session.type)?.component;
    if (!Tab) {
      return (
        <MissingTab
          title={session.title}
          isVisible={session.id === activeSessionId}
          onClose={() => handleTabClose(session.id)}
        />
      );
    }
    return (
      <Tab
        ref={refFor(session.id)}
        session={session}
        isVisible={session.id === activeSessionId || session.id === partnerId}
        onClose={() => handleTabClose(session.id)}
        onBackendSessionId={(backendId) =>
          setBackendSessionId(session.id, backendId)
        }
        onTransportResolved={(kind) => setSessionTransport(session.id, kind)}
        onTitle={(title) => setShellTitle(session.id, title)}
        onStatus={(status) => sessionStatus.set(session.id, status)}
        onResumeData={(data) => setResumeData(session.id, data)}
        onMenu={() => setMenuFor(session.id)}
        onShortcut={handleShortcut}
        onBackgroundColorChange={(color) => {
          setTerminalBackgroundColors((prev) =>
            prev[session.id] === color
              ? prev
              : { ...prev, [session.id]: color },
          );
        }}
      />
    );
  };

  return (
    // Around a terminal it takes the color of its scheme, a tool has its
    // header right under the status bar.
    <Surface
      ref={rootRef}
      onLayout={measureRoot}
      color={
        activeTerminalBgColor ??
        (activeSession && !activeIsTerminal ? color("frame") : undefined)
      }
      className="flex-1 flex-row"
      style={{ paddingLeft: side.left, paddingRight: side.right }}
    >
      <View className="flex-1" style={{ paddingTop: insets.top }}>
        <View
          style={{
            flex: 1,
            marginBottom: bars.marginBottom(
              !!activeSession?.type &&
                !features.sessionHas(activeSession.type, "terminal-input"),
            ),
          }}
        >
          <SessionStage
            sessions={sessions}
            activeSessionId={activeSessionId}
            activeSession={activeSession}
            split={split}
            companions={companions}
            win={win}
            onPartnerTouch={handleTabPress}
            renderSession={renderSession}
          />
          {sessions.length > 1 ? (
            <>
              <TabSwipeEdge side="left" onSwipe={() => stepTab(-1)} />
              <TabSwipeEdge side="right" onSwipe={() => stepTab(1)} />
            </>
          ) : null}
        </View>

        {/* Connections panel: full screen when no sessions, overlay when sessions exist */}
        {(sessions.length === 0 || showConnectionsPanel) && (
          <StageOverlay
            zIndex={1010}
            // Like the strip or the header right under it.
            top={
              sessions.length === 0 && layout.nav === "sidebar"
                ? "content"
                : "frame"
            }
          >
            {sessions.length === 0 ? (
              <MainScreen>
                <ConnectionsPanel besideHosts={layout.nav === "sidebar"} />
              </MainScreen>
            ) : (
              <Screen
                title={t("sessions.connections")}
                onBack={closeConnectionsPanel}
              >
                <ConnectionsPanel onClose={closeConnectionsPanel} />
              </Screen>
            )}
          </StageOverlay>
        )}

        <SessionBars
          layout={bars}
          tabRefs={tabRefs}
          activeSession={activeSession}
          activeSessionId={activeSessionId}
          activeIsTerminal={activeIsTerminal}
          isCustomKeyboardVisible={isCustomKeyboardVisible}
          keyboardHidden={keyboardIntentionallyHiddenRef.current}
          keyboardIntentionallyHiddenRef={keyboardIntentionallyHiddenRef}
          rdpKeyboardOpen={keys.isRdpKeyboardOpen}
          onKeyCommand={handleKeyCommand}
          tabBar={{
            sessions,
            activeSessionId,
            onTabPress: handleTabPress,
            onTabClose: handleTabClose,
            onAddSession: handleAddSession,
            onToggleKeyboard: handleToggleKeyboard,
            isCustomKeyboardVisible,
            onKeyboard: keyboard,
            keyboardUp: systemKeyboardUp,
            onHideKeyboard: () => setKeyboardIntentionallyHidden(true),
            onShowKeyboard: () => setKeyboardIntentionallyHidden(false),
            keyboardIntentionallyHiddenRef,
            onShowConnections: () => {
              setKeyboardIntentionallyHidden(true);
              Keyboard.dismiss();
              keyboard("blur");
              setShowConnectionsPanel(true);
            },
            hasBackgroundSessions: backgroundTabRecords.some(
              (r) => !sessions.find((s) => s.instanceId === r.id),
            ),
            onTabMenu: setMenuFor,
            onTabMove: moveSession,
            sidebar: layout.fitsSidebar
              ? {
                  shown: !sidebar.hidden,
                  toggle: () => updateSidebar({ hidden: !sidebar.hidden }),
                }
              : undefined,
          }}
        />

        <SessionAccountProvider
          accountId={
            sessions.find((s) => s.id === sideList?.sessionId)?.accountId ??
            LOCAL_ACCOUNT_ID
          }
        >
          <SideList
            open={sideList?.id ?? null}
            onOpen={(id) => setSideList((prev) => prev && { ...prev, id })}
            onClose={closeSideList}
            terminalRef={
              (sideList && tabRefs.current[sideList.sessionId]) || NO_TERMINAL
            }
            host={sessions.find((s) => s.id === sideList?.sessionId)?.host}
          />
        </SessionAccountProvider>

        <SessionMenu
          session={sessions.find((s) => s.id === menuFor) ?? null}
          index={sessions.findIndex((s) => s.id === menuFor)}
          count={sessions.length}
          handle={menuFor ? (tabRefs.current[menuFor]?.current ?? null) : null}
          onClose={() => setMenuFor(null)}
          onRename={(title) => menuFor && renameSession(menuFor, title)}
          onDuplicate={() => menuFor && duplicateSession(menuFor)}
          onMove={(to) => menuFor && moveSession(menuFor, to)}
          onCloseTab={() => menuFor && handleTabClose(menuFor)}
          companions={companionsOf(sessions.find((s) => s.id === menuFor))}
          companionOpen={menuFor ? (companionFor[menuFor] ?? null) : null}
          companionAsTab={!isTablet}
          splitTargets={splitOk ? sessions.filter((s) => s.id !== menuFor) : []}
          splitOn={
            !!partnerId &&
            (menuFor === activeSessionId || menuFor === partnerId)
          }
          onSplit={(id) => {
            if (!id) {
              setSplitWith(null);
              return;
            }
            if (menuFor && menuFor !== activeSessionId)
              setActiveSession(menuFor);
            setSplitWith(id);
          }}
          onCloseAll={() => {
            setSplitWith(null);
            closeAllSessions();
          }}
          onCompanion={(id) => {
            const session = sessions.find((s) => s.id === menuFor);
            if (session) toggleCompanion(session, id);
          }}
          onSideList={(id) => openSideList(id, menuFor)}
          onView={(item, ctx) => {
            keyboard("blur");
            setFeatureView({ item, ctx });
          }}
        />

        {featureView?.item.view ? (
          <StageOverlay zIndex={1020}>
            <SessionAccountProvider
              accountId={featureView.ctx.session.accountId}
            >
              <featureView.item.view
                ctx={featureView.ctx}
                onClose={() => setFeatureView(null)}
              />
            </SessionAccountProvider>
          </StageOverlay>
        ) : null}

        {HIDDEN_INPUT &&
          sessions.length > 0 &&
          !isCustomKeyboardVisible &&
          activeIsTerminal && (
            <HiddenKeyboardInput
              inputRef={keys.hiddenInputRef}
              input={input}
              tabRefs={tabRefs}
              activeSessionId={activeSessionId}
              activeIsTerminal={activeIsTerminal}
              isCustomKeyboardVisible={isCustomKeyboardVisible}
              keyboard={keyboard}
              keyboardIntentionallyHiddenRef={keyboardIntentionallyHiddenRef}
              setKeyboardIntentionallyHidden={setKeyboardIntentionallyHidden}
            />
          )}
      </View>
    </Surface>
  );
}
