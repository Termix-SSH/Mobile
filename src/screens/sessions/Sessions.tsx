import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  View,
  Keyboard,
  Platform,
  BackHandler,
  AppState,
  StyleSheet,
  TextInput,
} from "react-native";
import { useThemeColor } from "@/contexts/ThemeContext";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import {
  SessionType,
  type TerminalSession,
  useTerminalSessions,
} from "@/contexts/TerminalSessionsContext";
import { accounts } from "@/core/accounts";
import { SessionAccountProvider } from "@/core/accounts/session";
import { LOCAL_ACCOUNT_ID } from "@/core/accounts/types";
import { useKeyboard } from "@/contexts/KeyboardContext";
import type { TerminalHandle } from "@/features/terminal/Terminal";
import { features, useRegistryVersion } from "@/core/features";
import { MissingTab } from "@/screens/sessions/MissingTab";
import { SideList } from "@/screens/sessions/SideList";
import { LINE_WIDTH } from "@/constants/tokens";
import { sessionHandles } from "@/core/sessions/handles";
import { sessionStatus } from "@/core/sessions/status";
import { isAppLocked, onAppUnlocked } from "@/core/lock";
import { ConnectionsPanel } from "@/screens/sessions/ConnectionsPanel";
import { Screen } from "@/components/Screen";
import { Pane, Surface, TOOL_ROW_HEIGHT } from "@/ui";
import {
  BottomBarShown,
  SafeAreaPadded,
  useBottomInset,
  useSideInsets,
} from "@/ui/bottom-inset";
import TabBar from "@/screens/sessions/navigation/TabBar";
import { SessionMenu } from "@/screens/sessions/SessionMenu";
import { keyBarHeight } from "@/features/terminal/keys/compact";
import { shellLayout } from "@/screens/shell/layout";
import { MainScreen } from "@/screens/shell/MainScreen";
import { updateSidebar, useSidebar } from "@/screens/shell/store";
import {
  SPLIT_RATIO_KEY,
  useStoredNumber,
} from "@/screens/sessions/stored-number";
import { CompanionPane } from "@/screens/sessions/CompanionPane";
import { TabSwipeEdge } from "@/screens/sessions/TabSwipeEdge";
import {
  clampRatio,
  nearFold,
  partnerAfterActivate,
  splitEdges,
  splitPartner,
} from "@/screens/sessions/split";
import { SplitDivider } from "@/screens/sessions/SplitDivider";
import {
  keyRowUnderCrease,
  laptopKeysHeight,
  sessionBarPlacement,
} from "@/screens/sessions/laptop";
import { neighborTab, tabNumber } from "@/contexts/session-tabs";
import type {
  SessionMenuContext,
  SessionMenuItemDef,
} from "@/core/features/types";
import { useWindowInfo } from "@/utils/window-class";
import { getMaxKeyboardHeight } from "@/utils/responsive";
import {
  addKeyCommandListener,
  setHardwareKeyboardEnabled,
} from "@/modules/hardware-keyboard";
import TerminalImeInput, {
  callImeInput,
  type TerminalImeInputHandle,
} from "@/modules/terminal-ime-input";
import {
  type TerminalSpecialKeyEvent,
  type TerminalSpecialKeyRecord,
  isDuplicateTerminalSpecialKey,
  makeTerminalSpecialKeyRecord,
  translateCommittedText,
  translateSpecialKeyEvent,
} from "@/features/terminal/keyboard/terminalInputMapping";
import { XTERM_FALLBACK } from "@/features/terminal/fallback";
import { SHOWCASE } from "@/showcase/enabled";
import { onShowcaseRequest } from "@/showcase/requests";
import { t } from "@/i18n";

// The native terminal reads the keyboard itself; the hidden input is for the xterm fallback.
const HIDDEN_INPUT = XTERM_FALLBACK;

// The key row keeps its own sticky modifiers now; typed text gets none.
const NO_MODIFIERS = { ctrl: false, alt: false, shift: false };
// Far enough right that a hidden tab is never on screen, whatever the window size.
const OFFSCREEN = 100000;
// Stands in until a new tab's ref exists
const NO_TERMINAL: React.RefObject<TerminalHandle | null> = { current: null };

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
  const hiddenInputRef = useRef<TerminalImeInputHandle | null>(null);
  // Tab handles by session id. Tabs with "terminal-input" hand out a TerminalHandle.
  // Tool tabs hand out other handles, so call terminal methods with ?.().
  const tabRefs = useRef<Record<string, React.RefObject<any>>>({});
  const refFor = (id: string) => (tabRefs.current[id] ??= React.createRef());
  const compositionActiveRef = useRef(false);
  const lastSpecialKeyRef = useRef<TerminalSpecialKeyRecord | null>(null);
  const [terminalBackgroundColors, setTerminalBackgroundColors] = useState<
    Record<string, string>
  >({});

  // The keys panel stands in for the keyboard, capped so a sideways phone keeps some terminal.
  const maxKeyboardHeight = getMaxKeyboardHeight(height, isLandscape, isIPad);
  const effectiveKeyboardHeight = isLandscape
    ? Math.min(lastKeyboardHeight, maxKeyboardHeight)
    : lastKeyboardHeight;
  // The system keyboard covers what it covers, so the bars must sit on its real top.
  const currentKeyboardHeight = keyboardHeight;

  const KEYBOARD_BAR_HEIGHT = keyBarHeight(isLandscape, win.isShort);
  // Same as the key row, so the tab bar stays put when the panel swaps with the keyboard.
  const CUSTOM_KEYBOARD_TAB_HEIGHT = KEYBOARD_BAR_HEIGHT;

  // Folded like a laptop: distances from the bottom of this screen to each side of the crease.
  const laptopFold =
    layout.laptop && fold && rootFrame
      ? {
          above: rootFrame.y + rootFrame.height - fold.start,
          below: rootFrame.y + rootFrame.height - fold.end,
        }
      : null;

  const customKeyboardHeight = laptopFold
    ? laptopKeysHeight(laptopFold, CUSTOM_KEYBOARD_TAB_HEIGHT, TOOL_ROW_HEIGHT)
    : Math.max(win.isShort ? 140 : 200, Math.min(effectiveKeyboardHeight, 500));
  // When the system keyboard is dismissed the keyboard bar reserves the
  // home-indicator safe area below its keys. The TabBar floats directly on top
  // of the bar, so it must be lifted by the keys' height PLUS that same
  // reservation - otherwise the reserved space falls between the TabBar and the
  // keys and the TabBar looks bottom-heavy. Keep these two in lockstep.
  const KEYBOARD_BAR_BOTTOM_INSET = Math.max(bottomInset, 8);
  const KEYBOARD_BAR_HEIGHT_EXTENDED =
    KEYBOARD_BAR_HEIGHT + KEYBOARD_BAR_BOTTOM_INSET;

  const activeSession = sessions.find(
    (session) => session.id === activeSessionId,
  );
  const activeIsTerminal = features.sessionHas(
    activeSession?.type,
    "terminal-input",
  );
  // The active tab's own key row and keys panel.
  const chrome = activeSession
    ? features.sessionTab(activeSession.type)?.inputChrome
    : undefined;
  const KeyRowBar = chrome?.keyRow;
  const BottomToolbar = chrome?.keyPanel;

  const getActiveTerminalRef = useCallback(() => {
    return activeSessionId ? tabRefs.current[activeSessionId] : null;
  }, [activeSessionId]);

  // Timers fire after the tab changed, so they read the active tab from here.
  const activeIdRef = useRef(activeSessionId);
  useEffect(() => {
    activeIdRef.current = activeSessionId;
  }, [activeSessionId]);

  /** Shows or hides the keyboard on the active terminal. */
  const keyboard = useCallback((action: "focus" | "blur" | "clear") => {
    // Never focus under the lock pad, or the keyboard covers it (#100).
    if (action === "focus" && isAppLocked()) return;
    // Store shots show the terminal, not the keyboard.
    if (action === "focus" && SHOWCASE) return;
    if (HIDDEN_INPUT) {
      callImeInput(hiddenInputRef, action);
      return;
    }
    const id = activeIdRef.current;
    const target = id ? tabRefs.current[id]?.current?.keyTarget?.() : null;
    if (action === "focus") target?.focus();
    else if (action === "blur") target?.blur();
  }, []);

  // Give the keyboard back once the lock pad is gone.
  useEffect(
    () =>
      onAppUnlocked(() => {
        if (
          activeIsTerminal &&
          !isCustomKeyboardVisible &&
          !keyboardIntentionallyHiddenRef.current
        ) {
          setTimeout(() => keyboard("focus"), 100);
        }
      }),
    [activeIsTerminal, isCustomKeyboardVisible, keyboard],
  );

  const dispatchCommittedText = useCallback(
    (text: string) => {
      const activeRef = getActiveTerminalRef();
      if (!activeRef?.current || !text) {
        return;
      }

      const translatedText = translateCommittedText(text, NO_MODIFIERS);
      if (translatedText) {
        activeRef.current.sendInput(translatedText);
      }
    },
    [getActiveTerminalRef],
  );

  const dispatchSpecialKey = useCallback(
    (event: TerminalSpecialKeyEvent) => {
      if (compositionActiveRef.current) {
        return;
      }

      const now = Date.now();
      if (
        isDuplicateTerminalSpecialKey(lastSpecialKeyRef.current, event, now)
      ) {
        return;
      }

      const translatedKey = translateSpecialKeyEvent(event);
      if (!translatedKey) {
        return;
      }

      const activeRef = getActiveTerminalRef();
      if (!activeRef?.current) {
        return;
      }

      lastSpecialKeyRef.current = makeTerminalSpecialKeyRecord(event, now);
      const handle = activeRef.current;
      (handle.sendKeySequence ?? handle.sendInput)(translatedKey);
    },
    [getActiveTerminalRef],
  );

  const [isRdpKeyboardOpen, setIsRdpKeyboardOpen] = useState(false);

  useEffect(() => {
    // Only the xterm fallback has a hidden input to clear.
    if (HIDDEN_INPUT && activeIsTerminal && !isCustomKeyboardVisible) {
      keyboard("clear");
    }
    compositionActiveRef.current = false;
    lastSpecialKeyRef.current = null;
  }, [activeSessionId, activeIsTerminal, isCustomKeyboardVisible, keyboard]);

  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", () => {
      if (features.sessionHas(activeSession?.type, "own-keyboard"))
        setIsRdpKeyboardOpen(true);
    });
    const hide = Keyboard.addListener("keyboardDidHide", () =>
      setIsRdpKeyboardOpen(false),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, [activeSession?.type]);

  // The bars sit on the real keyboard. Opened by a tap on the terminal, it still lifts them.
  const systemKeyboardUp = isKeyboardVisible && currentKeyboardHeight > 0;
  // Read by effects that run right after a tab switch, before the keyboard moves.
  const keyboardUpRef = useRef(systemKeyboardUp);
  keyboardUpRef.current = systemKeyboardUp;
  const activeIsTerminalRef = useRef(activeIsTerminal);
  activeIsTerminalRef.current = activeIsTerminal;
  const keysPanelRef = useRef(isCustomKeyboardVisible);
  keysPanelRef.current = isCustomKeyboardVisible;

  // Closing the keys panel brings the keyboard up a moment later. Hold the bars
  // where they are until it arrives, so they don't drop to the bottom and back.
  const [keyboardComing, setKeyboardComing] = useState(false);
  useEffect(() => {
    if (!keyboardComing) return;
    if (systemKeyboardUp) {
      setKeyboardComing(false);
      return;
    }
    const timer = setTimeout(() => setKeyboardComing(false), 800);
    return () => clearTimeout(timer);
  }, [keyboardComing, systemKeyboardUp]);
  const barsOnKeyboard = systemKeyboardUp || keyboardComing;
  const barsKeyboardHeight = systemKeyboardUp
    ? currentKeyboardHeight
    : customKeyboardHeight;

  // Laptop fold: the terminal gets the top half, keys go on the bottom half, and the
  // tab bar joins them there when it fits.
  const laptop = activeIsTerminal ? laptopFold : null;
  // The system keyboard there claims the crease, so the key row takes the gap under it.
  const keyRowBottom =
    systemKeyboardUp && !isCustomKeyboardVisible
      ? keyRowUnderCrease(currentKeyboardHeight, KEYBOARD_BAR_HEIGHT, laptop)
      : null;

  const tabBarOnKeys = () => {
    if (isCustomKeyboardVisible) {
      return CUSTOM_KEYBOARD_TAB_HEIGHT + customKeyboardHeight;
    }
    if (keyRowBottom !== null) return keyRowBottom + KEYBOARD_BAR_HEIGHT;

    return barsOnKeyboard
      ? KEYBOARD_BAR_HEIGHT + barsKeyboardHeight
      : KEYBOARD_BAR_HEIGHT_EXTENDED;
  };

  const getTabBarBottomPosition = () => {
    if (!activeIsTerminal) {
      return bottomInset;
    }
    return sessionBarPlacement(tabBarOnKeys(), TOOL_ROW_HEIGHT, laptop).bottom;
  };

  // No active tab lays out like a terminal, as before.
  const getBottomMargin = (sessionType?: SessionType) => {
    if (sessionType && !features.sessionHas(sessionType, "terminal-input")) {
      return TOOL_ROW_HEIGHT + bottomInset;
    }
    return sessionBarPlacement(tabBarOnKeys(), TOOL_ROW_HEIGHT, laptop).margin;
  };

  // A keyboard that came up, from a tap on the terminal too, ends a hide from the tab bar.
  useEffect(() => {
    if (systemKeyboardUp && keyboardIntentionallyHiddenRef.current) {
      setKeyboardIntentionallyHidden(false);
    }
  }, [
    systemKeyboardUp,
    keyboardIntentionallyHiddenRef,
    setKeyboardIntentionallyHidden,
  ]);

  // A tap on the terminal brings the keyboard up, so the keys panel closes.
  // A search field inside the panel keeps it open.
  const prevKeyboardUpRef = useRef(systemKeyboardUp);
  useEffect(() => {
    const cameUp = systemKeyboardUp && !prevKeyboardUpRef.current;
    prevKeyboardUpRef.current = systemKeyboardUp;
    if (!cameUp || !isCustomKeyboardVisible || !activeIsTerminal) return;
    if (TextInput.State.currentlyFocusedInput()) return;
    toggleCustomKeyboard();
    setKeyboardIntentionallyHidden(false);
    setTimeout(() => {
      const ref = activeSessionId ? tabRefs.current[activeSessionId] : null;
      ref?.current?.fit?.();
      setTimeout(() => ref?.current?.scrollToBottom?.(), 50);
    }, 300);
  }, [
    systemKeyboardUp,
    isCustomKeyboardVisible,
    activeIsTerminal,
    activeSessionId,
    toggleCustomKeyboard,
    setKeyboardIntentionallyHidden,
  ]);

  useEffect(() => {
    const next: Record<string, React.RefObject<any>> = {};
    for (const s of sessions) {
      next[s.id] = refFor(s.id);
    }
    tabRefs.current = next;
    const offs = sessions.map((s) =>
      sessionHandles.register(
        s.id,
        () => tabRefs.current[s.id]?.current ?? null,
      ),
    );
    return () => offs.forEach((off) => off());
  }, [sessions]);

  // Panels beside a tab (tablets), by session id.
  const isTablet = win.canSplit;
  const [companionFor, setCompanionFor] = useState<Record<string, string>>({});
  const companionsOf = useCallback((session: TerminalSession | undefined) => {
    if (!session) return [];
    const ctx = {
      account: accounts.find(session.accountId) ?? accounts.active(),
      client: accounts.client(session.accountId),
    };
    return features.companionsFor(session.type, session.host, ctx);
  }, []);
  const seenForCompanions = useRef(new Set<string>());
  useEffect(() => {
    const opened: Record<string, string> = {};
    for (const s of sessions) {
      if (seenForCompanions.current.has(s.id)) continue;
      seenForCompanions.current.add(s.id);
      if (!isTablet || s.restored) continue;
      const auto = companionsOf(s).find((c) => c.layout?.().autoOpen);
      if (auto) opened[s.id] = auto.id;
    }
    if (Object.keys(opened).length) {
      setCompanionFor((prev) => ({ ...prev, ...opened }));
    }
  }, [sessions, isTablet, companionsOf]);
  const toggleCompanion = useCallback(
    (session: TerminalSession, companionId: string) => {
      if (!isTablet) {
        const def = companionsOf(session).find((c) => c.id === companionId);
        if (def?.phoneTabType) {
          addSession(session.host, def.phoneTabType, {
            accountId: session.accountId,
            origin: session.origin,
            linkedSessionId: session.id,
          });
        }
        return;
      }
      setCompanionFor((prev) => {
        const next = { ...prev };
        if (next[session.id] === companionId) delete next[session.id];
        else next[session.id] = companionId;
        return next;
      });
    },
    [isTablet, companionsOf, addSession],
  );

  // Two tabs side by side on large screens. Kept in memory only.
  const [splitWith, setSplitWith] = useState<string | null>(null);
  // A saved ratio means the divider was dragged; with none it sits on a fold if there is one.
  const [savedRatio, setSavedRatio] = useStoredNumber(SPLIT_RATIO_KEY);
  const [dragRatio, setDragRatio] = useState<number | null>(null);
  const splitRatio = dragRatio ?? clampRatio(savedRatio ?? 0.5);
  const splitOnFoldWanted = dragRatio == null && savedRatio == null;
  useEffect(
    () => (SHOWCASE ? onShowcaseRequest("split", setSplitWith) : undefined),
    [],
  );
  const [stageWidth, setStageWidth] = useState(0);
  const stageRef = useRef<View>(null);
  const [stageX, setStageX] = useState<number | null>(null);
  const measureStage = () =>
    stageRef.current?.measureInWindow((x) =>
      setStageX((prev) => (prev === x ? prev : x)),
    );
  const splitOk = win.canSplit;
  const partnerId = splitOk
    ? splitPartner(
        sessions.map((s) => s.id),
        activeSessionId,
        splitWith,
      )
    : null;
  const ratioBase = useRef(splitRatio);

  // A tab switch keeps the keyboard as it was. Up: the new terminal takes it (it waits until
  // it is on screen) and iOS moves it over without hiding it, which also lets go of the old
  // one. Down: nothing is focused, so it stays down.
  const prevActiveRef = useRef<string | null>(activeSessionId);
  useEffect(() => {
    const prev = prevActiveRef.current;
    prevActiveRef.current = activeSessionId;
    if (HIDDEN_INPUT || !prev || prev === activeSessionId) return;
    const shown = activeSessionId ? tabRefs.current[activeSessionId] : null;
    const next = shown?.current?.keyTarget?.() ?? null;
    const keyboardUp = keyboardUpRef.current;
    const keepKeyboard =
      !!next && keyboardUp && !isCustomKeyboardVisible && !isAppLocked();
    if (keepKeyboard) next.focus();
    else if (keyboardUp)
      tabRefs.current[prev]?.current?.keyTarget?.()?.blur?.();
    // A tab resized while hidden can come back scrolled above its live screen.
    const timer = setTimeout(() => shown?.current?.scrollToBottom?.(), 120);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSessionId]);

  // Coming back to Sessions: leaving it took the keyboard away, so give it back.
  const hasSessions = sessions.length > 0;
  useFocusEffect(
    React.useCallback(() => {
      if (!hasSessions) return;
      const timeoutId = setTimeout(() => {
        if (
          activeIsTerminalRef.current &&
          !keysPanelRef.current &&
          !keyboardIntentionallyHiddenRef.current
        ) {
          keyboard("focus");
        }
      }, 250);
      return () => clearTimeout(timeoutId);
    }, [hasSessions, keyboard, keyboardIntentionallyHiddenRef]),
  );

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextAppState) => {
      // Connections hear about the app state from the session lifecycle.
      if (nextAppState === "active") {
        if (
          sessions.length > 0 &&
          activeIsTerminal &&
          !isCustomKeyboardVisible &&
          !keyboardIntentionallyHiddenRef.current
        ) {
          setTimeout(() => {
            keyboard("focus");
          }, 500);
        }
      }
    });

    return () => {
      subscription.remove();
    };
  }, [sessions, activeSession?.type, isCustomKeyboardVisible]);

  useEffect(() => {
    if (Platform.OS === "android" && sessions.length > 0) {
      const backHandler = BackHandler.addEventListener(
        "hardwareBackPress",
        () => {
          if (showConnectionsPanel) {
            setShowConnectionsPanel(false);
            return true;
          }
          if (isKeyboardVisible) {
            setKeyboardIntentionallyHidden(true);
            keyboard("blur");
            Keyboard.dismiss();
            return true;
          }
          return false;
        },
      );

      return () => {
        backHandler.remove();
      };
    }
  }, [sessions.length, isKeyboardVisible, showConnectionsPanel]);

  useEffect(() => {
    if (keyboardHeight > 0) {
      setLastKeyboardHeight(keyboardHeight);
    }
  }, [keyboardHeight, setLastKeyboardHeight]);

  useEffect(() => {
    setHardwareKeyboardEnabled(HIDDEN_INPUT);
    return () => setHardwareKeyboardEnabled(false);
  }, []);

  // The native terminal follows its own size; this is a safety net, and the xterm fallback needs it.
  useEffect(() => {
    const activeRef = activeSessionId ? tabRefs.current[activeSessionId] : null;
    const timer = setTimeout(() => activeRef?.current?.fit?.(), 100);
    return () => clearTimeout(timer);
  }, [
    keyboardHeight,
    activeSessionId,
    win.width,
    win.height,
    isCustomKeyboardVisible,
    customKeyboardHeight,
  ]);

  useEffect(() => {
    if (Platform.OS !== "ios" || !HIDDEN_INPUT) return;
    const sub = addKeyCommandListener((event) => {
      dispatchSpecialKey({
        key: event.input === "\t" ? "Tab" : event.input,
        shift: event.shift,
        ctrl: event.ctrl,
        alt: event.alt,
        source: "ios-keycommand",
      });
    });
    return () => sub?.remove();
  }, [dispatchSpecialKey]);

  const handleTabPress = (sessionId: string) => {
    const session = sessions.find((s) => s.id === sessionId);
    setKeyboardIntentionallyHidden(false);

    setSplitWith((prev) =>
      partnerAfterActivate(activeSessionId, prev, sessionId),
    );
    setActiveSession(sessionId);
    // A new tab gets focus from the focus effect; this covers a tap on the open one.
    if (sessionId !== activeSessionId) return;
    setTimeout(() => {
      if (
        features.sessionHas(session?.type, "terminal-input") &&
        !isCustomKeyboardVisible
      ) {
        keyboard("focus");
      }
    }, 100);
  };

  const handleShortcut = (id: string) => {
    const n = tabNumber(id);
    if (n !== null) {
      const target = sessions[n - 1];
      if (target) handleTabPress(target.id);
      return;
    }
    if (id === "nextTab") stepTab(1);
    else if (id === "prevTab") stepTab(-1);
    else if (id === "newTab" && activeSessionId) {
      duplicateSession(activeSessionId);
    } else if (id === "closeTab" && activeSessionId) {
      handleTabClose(activeSessionId);
    }
  };

  const stepTab = (step: 1 | -1) => {
    const next = neighborTab(sessions, activeSessionId, step);
    if (next) handleTabPress(next.id);
  };

  const handleTabClose = (sessionId: string) => {
    // Closing the focused terminal would drop the keyboard before the next tab takes it.
    // Switch first like a tab press, so the keyboard moves over, then remove it.
    const rest = sessions.filter((s) => s.id !== sessionId);
    const next = rest[rest.length - 1];
    if (
      !HIDDEN_INPUT &&
      sessionId === activeSessionId &&
      keyboardUpRef.current &&
      !isCustomKeyboardVisible &&
      next &&
      features.sessionHas(next.type, "terminal-input")
    ) {
      handleTabPress(next.id);
      setTimeout(() => removeSession(sessionId), 250);
      return;
    }
    removeSession(sessionId);
    setTimeout(() => {
      if (activeIsTerminal && !isCustomKeyboardVisible && sessions.length > 1) {
        keyboard("focus");
      }
    }, 100);
  };

  const closeConnectionsPanel = useCallback(() => {
    setShowConnectionsPanel(false);
    if (activeIsTerminal && !isCustomKeyboardVisible) {
      setKeyboardIntentionallyHidden(false);
      setTimeout(() => keyboard("focus"), 100);
    }
  }, [
    activeSession?.type,
    isCustomKeyboardVisible,
    setKeyboardIntentionallyHidden,
  ]);

  const handleAddSession = () => {
    router.navigate("/hosts" as any);
  };

  const handleToggleKeyboard = () => {
    if (isCustomKeyboardVisible) {
      setKeyboardComing(true);
      toggleCustomKeyboard();
      setKeyboardIntentionallyHidden(false);
      setTimeout(() => {
        keyboard("focus");
      }, 50);
      setTimeout(() => {
        const activeRef = activeSessionId
          ? tabRefs.current[activeSessionId]
          : null;
        if (activeRef?.current) {
          activeRef.current?.fit?.();
          setTimeout(() => {
            activeRef.current?.scrollToBottom?.();
          }, 50);
        }
      }, 300);
    } else {
      toggleCustomKeyboard();
      setKeyboardIntentionallyHidden(false);
      requestAnimationFrame(() => {
        keyboard("blur");
      });
      setTimeout(() => {
        const activeRef = activeSessionId
          ? tabRefs.current[activeSessionId]
          : null;
        if (activeRef?.current) {
          activeRef.current?.fit?.();
          setTimeout(() => {
            activeRef.current?.scrollToBottom?.();
          }, 50);
        }
      }, 300);
    }
  };

  // Folding like a laptop puts the keys panel on the bottom half. Opening flat again
  // closes it, unless it was already up before the fold.
  const openedForLaptop = useRef(false);
  const laptopNow = !!laptopFold;
  useEffect(() => {
    if (laptopNow) {
      if (
        activeIsTerminal &&
        !isCustomKeyboardVisible &&
        !systemKeyboardUp &&
        !isAppLocked()
      ) {
        openedForLaptop.current = true;
        handleToggleKeyboard();
      }
    } else if (openedForLaptop.current) {
      openedForLaptop.current = false;
      if (isCustomKeyboardVisible) toggleCustomKeyboard();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [laptopNow]);

  // Snippets and history come up from the bottom, over a tab.
  const [sideList, setSideList] = useState<{
    id: string;
    sessionId: string;
  } | null>(null);
  const sideListTookKeyboard = useRef(false);
  const openSideList = useCallback(
    (id: string, sessionId: string | null = activeIdRef.current) => {
      if (!sessionId) return;
      sideListTookKeyboard.current = keyboardUpRef.current;
      keyboard("blur");
      setSideList({ id, sessionId });
    },
    [keyboard, setSideList],
  );
  const closeSideList = useCallback(() => {
    setSideList(null);
    if (!sideListTookKeyboard.current) return;
    sideListTookKeyboard.current = false;
    setTimeout(() => keyboard("focus"), 100);
  }, [keyboard, setSideList]);

  useEffect(() => {
    if (!SHOWCASE) return;
    const off = [
      onShowcaseRequest("menu", setMenuFor),
      onShowcaseRequest("sideList", (id) => openSideList(id)),
    ];
    return () => off.forEach((f) => f());
  }, [openSideList]);

  // Key row commands: "panel.<id>" opens a side list, the rest go to the tab.
  const handleKeyCommand = useCallback(
    (id: string) => {
      if (id.startsWith("panel.")) {
        openSideList(id.slice("panel.".length));
        return;
      }
      const handle = activeIdRef.current
        ? tabRefs.current[activeIdRef.current]?.current
        : null;
      handle?.command?.(id);
    },
    [openSideList],
  );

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
            marginBottom: getBottomMargin(activeSession?.type),
          }}
        >
          {(() => {
            // A crease across the stage holds the divider, so each tab keeps its own half.
            const stageFold =
              fold?.axis === "vertical" && stageX !== null
                ? { start: fold.start - stageX, end: fold.end - stageX }
                : null;
            const splitAt = splitEdges(
              stageWidth,
              splitRatio,
              stageFold,
              splitOnFoldWanted,
            );
            const onFold = splitAt.onFold;
            // Each tab keeps its own wrapper, so starting or ending a split never remounts it.
            // Hidden tabs only move off screen. A zIndex change re-inserts the native views,
            // and pointerEvents none on the tab that has the keyboard makes iOS drop it.
            const paneStyle = (id: string) => {
              const shown = id === activeSessionId || id === partnerId;
              if (!partnerId || !shown) {
                return [
                  StyleSheet.absoluteFill,
                  { transform: [{ translateX: shown ? 0 : OFFSCREEN }] },
                ];
              }
              const order = sessions.findIndex((s) => s.id === id);
              const other = sessions.findIndex(
                (s) =>
                  s.id === (id === partnerId ? activeSessionId : partnerId),
              );
              const left = order < other;
              return [
                {
                  position: "absolute" as const,
                  top: 0,
                  bottom: 0,
                  left: left ? 0 : splitAt.end,
                  width: left ? splitAt.start : stageWidth - splitAt.end,
                },
              ];
            };
            const tabs = (
              <View
                ref={stageRef}
                style={{ flex: 1 }}
                onLayout={(e) => {
                  setStageWidth(e.nativeEvent.layout.width);
                  measureStage();
                }}
              >
                {sessions.map((session) => {
                  return (
                    <View
                      key={session.id}
                      // A tab never gets moved to another parent when it shows or hides.
                      collapsable={false}
                      style={paneStyle(session.id)}
                      onTouchStart={
                        session.id === partnerId
                          ? () => handleTabPress(session.id)
                          : undefined
                      }
                    >
                      <SessionAccountProvider accountId={session.accountId}>
                        <SafeAreaPadded.Provider value>
                          <BottomBarShown.Provider value>
                            {renderSession(session)}
                          </BottomBarShown.Provider>
                        </SafeAreaPadded.Provider>
                      </SessionAccountProvider>
                    </View>
                  );
                })}
                {partnerId ? (
                  <SplitDivider
                    label={t("sessions.resizeSplitView")}
                    crease={onFold}
                    width={splitAt.end - splitAt.start}
                    style={{
                      position: "absolute",
                      top: 0,
                      bottom: 0,
                      left: splitAt.start,
                    }}
                    onStart={() => {
                      ratioBase.current =
                        (splitAt.start + splitAt.end) / 2 / (stageWidth || 1);
                    }}
                    onMove={(dx) => {
                      if (stageWidth > 0) {
                        setDragRatio(
                          clampRatio(ratioBase.current + dx / stageWidth),
                        );
                      }
                    }}
                    onEnd={(dx) => {
                      setDragRatio(null);
                      if (stageWidth <= 0) return;
                      const next = clampRatio(
                        ratioBase.current + dx / stageWidth,
                      );
                      const foldNear =
                        stageFold && nearFold(next * stageWidth, stageFold);
                      setSavedRatio(foldNear ? null : next);
                    }}
                  />
                ) : null}
              </View>
            );
            const companionId =
              isTablet && activeSession && !partnerId
                ? companionFor[activeSession.id]
                : null;
            const def = companionId
              ? companionsOf(activeSession).find((c) => c.id === companionId)
              : null;
            if (!activeSession || !def) return tabs;
            const paneSide = def.layout?.().side ?? "right";
            const pane = (
              <SessionAccountProvider
                key={`companion-${activeSession.id}`}
                accountId={activeSession.accountId}
              >
                <SafeAreaPadded.Provider value>
                  <BottomBarShown.Provider value>
                    <CompanionPane
                      def={def}
                      side={paneSide}
                      screenWidth={win.width}
                      props={{
                        session: activeSession,
                        getHandle: () => sessionHandles.get(activeSession.id),
                        isVisible: true,
                        layout: "side",
                        close: () => toggleCompanion(activeSession, def.id),
                      }}
                    />
                  </BottomBarShown.Provider>
                </SafeAreaPadded.Provider>
              </SessionAccountProvider>
            );
            return (
              <View style={{ flex: 1, flexDirection: "row" }}>
                {paneSide === "left" ? pane : null}
                <View style={{ flex: 1 }}>{tabs}</View>
                {paneSide === "right" ? pane : null}
              </View>
            );
          })()}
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

        {sessions.length > 0 &&
          activeIsTerminal &&
          KeyRowBar &&
          !isCustomKeyboardVisible && (
            <View
              style={{
                position: "absolute",
                bottom:
                  keyRowBottom ?? (barsOnKeyboard ? barsKeyboardHeight : 0),
                left: 0,
                right: 0,
                height: barsOnKeyboard
                  ? KEYBOARD_BAR_HEIGHT
                  : KEYBOARD_BAR_HEIGHT_EXTENDED,
                zIndex: 1003,
                overflow: "visible",
                justifyContent: "center",
              }}
            >
              <SessionAccountProvider
                accountId={activeSession?.accountId ?? LOCAL_ACCOUNT_ID}
              >
                <KeyRowBar
                  terminalRef={
                    (activeSessionId && tabRefs.current[activeSessionId]) ||
                    NO_TERMINAL
                  }
                  host={activeSession?.host}
                  isVisible={true}
                  isKeyboardIntentionallyHidden={!barsOnKeyboard}
                  bottomInset={KEYBOARD_BAR_BOTTOM_INSET}
                  onCommand={handleKeyCommand}
                />
              </SessionAccountProvider>
            </View>
          )}

        {sessions.length > 0 &&
          features.sessionHas(activeSession?.type, "keyboard-cover") &&
          isCustomKeyboardVisible && (
            <Surface
              className="absolute inset-x-0 bottom-0"
              style={{ height: effectiveKeyboardHeight, zIndex: 1002 }}
            />
          )}

        <View
          style={{
            position: "absolute",
            bottom: getTabBarBottomPosition(),
            left: 0,
            right: 0,
            height: TOOL_ROW_HEIGHT,
            zIndex: 1004,
            display: isRdpKeyboardOpen ? "none" : "flex",
          }}
        >
          <TabBar
            sessions={sessions}
            activeSessionId={activeSessionId}
            onTabPress={handleTabPress}
            onTabClose={handleTabClose}
            onAddSession={handleAddSession}
            onToggleKeyboard={handleToggleKeyboard}
            isCustomKeyboardVisible={isCustomKeyboardVisible}
            onKeyboard={keyboard}
            keyboardUp={systemKeyboardUp}
            onHideKeyboard={() => setKeyboardIntentionallyHidden(true)}
            onShowKeyboard={() => setKeyboardIntentionallyHidden(false)}
            keyboardIntentionallyHiddenRef={keyboardIntentionallyHiddenRef}
            activeSessionType={activeSession?.type}
            onShowConnections={() => {
              setKeyboardIntentionallyHidden(true);
              Keyboard.dismiss();
              keyboard("blur");
              setShowConnectionsPanel(true);
            }}
            hasBackgroundSessions={backgroundTabRecords.some(
              (r) => !sessions.find((s) => s.instanceId === r.id),
            )}
            onTabMenu={setMenuFor}
            onTabMove={moveSession}
            sidebar={
              layout.fitsSidebar
                ? {
                    shown: !sidebar.hidden,
                    toggle: () => updateSidebar({ hidden: !sidebar.hidden }),
                  }
                : undefined
            }
          />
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
                  terminalRef={
                    (activeSessionId && tabRefs.current[activeSessionId]) ||
                    NO_TERMINAL
                  }
                  isVisible={isCustomKeyboardVisible}
                  keyboardHeight={customKeyboardHeight}
                  barHeight={CUSTOM_KEYBOARD_TAB_HEIGHT}
                  isKeyboardIntentionallyHidden={
                    keyboardIntentionallyHiddenRef.current
                  }
                  hostId={activeSession?.host?.id}
                  host={activeSession?.host}
                  onCommand={handleKeyCommand}
                />
              </SessionAccountProvider>
            </Surface>
          )}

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
            <TerminalImeInput
              ref={hiddenInputRef}
              style={{
                position: "absolute",
                bottom: -OFFSCREEN,
                left: -OFFSCREEN,
                width: LINE_WIDTH,
                height: LINE_WIDTH,
                opacity: 0,
                zIndex: -1,
              }}
              pointerEvents="box-none"
              onCommitText={({ nativeEvent }) => {
                dispatchCommittedText(nativeEvent.text);
              }}
              onSpecialKey={({ nativeEvent }) => {
                dispatchSpecialKey(nativeEvent);
              }}
              onCompositionStateChange={({ nativeEvent }) => {
                compositionActiveRef.current = nativeEvent.active;
                if (nativeEvent.active) {
                  lastSpecialKeyRef.current = null;
                }
              }}
              onImeFocus={() => {
                setKeyboardIntentionallyHidden(false);
              }}
              onImeBlur={() => {
                const activeRef = activeSessionId
                  ? tabRefs.current[activeSessionId]
                  : null;
                const isDialogOpen =
                  activeRef?.current?.isDialogOpen?.() || false;
                const isCurrentlySelecting =
                  activeRef?.current?.isSelecting?.() || false;

                if (
                  !keyboardIntentionallyHiddenRef.current &&
                  !isCustomKeyboardVisible &&
                  activeIsTerminal &&
                  !isDialogOpen &&
                  !isCurrentlySelecting
                ) {
                  requestAnimationFrame(() => {
                    const stillNotSelecting =
                      !activeRef?.current?.isSelecting?.();
                    if (stillNotSelecting) {
                      keyboard("focus");
                    }
                  });
                }
              }}
            />
          )}
      </View>
    </Surface>
  );
}

/** A full view over the session stage. The stage already keeps clear of the notch. */
function StageOverlay({
  zIndex,
  top = "content",
  children,
}: {
  zIndex: number;
  /** The color behind the status bar. */
  top?: "content" | "frame";
  children: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Pane
      tone={top}
      style={[StyleSheet.absoluteFill, { zIndex, paddingTop: insets.top }]}
    >
      <SafeAreaPadded.Provider value>{children}</SafeAreaPadded.Provider>
    </Pane>
  );
}
