import { useCallback, useEffect, useRef } from "react";
import type { TerminalSession } from "@/contexts/TerminalSessionsContext";
import { neighborTab, tabNumber } from "@/contexts/session-tabs";
import { features } from "@/core/features";
import { isAppLocked } from "@/core/lock";
import { partnerAfterActivate } from "./split";
import { HIDDEN_INPUT, useSessionKeyboard } from "./useSessionKeyboard";
import type { TabRefs } from "./useTabRefs";

/** Pressing, stepping through and closing tabs, and the keys panel toggle. */
export function useTabActions({
  tabRefs,
  keys,
  sessions,
  activeSessionId,
  activeSessionType,
  activeIsTerminal,
  isCustomKeyboardVisible,
  toggleCustomKeyboard,
  setActiveSession,
  removeSession,
  duplicateSession,
  setSplitWith,
  setKeyboardIntentionallyHidden,
  setShowConnectionsPanel,
  navigateToHosts,
  laptopNow,
}: {
  tabRefs: TabRefs;
  keys: ReturnType<typeof useSessionKeyboard>;
  sessions: TerminalSession[];
  activeSessionId: string | null;
  activeSessionType: string | undefined;
  activeIsTerminal: boolean;
  isCustomKeyboardVisible: boolean;
  toggleCustomKeyboard: () => void;
  setActiveSession: (id: string) => void;
  removeSession: (id: string) => void;
  duplicateSession: (id: string) => void;
  setSplitWith: React.Dispatch<React.SetStateAction<string | null>>;
  setKeyboardIntentionallyHidden: (hidden: boolean) => void;
  setShowConnectionsPanel: (show: boolean) => void;
  navigateToHosts: () => void;
  /** Bent like a laptop, the keys panel goes on the bottom half. */
  laptopNow: boolean;
}) {
  const { keyboard, keyboardUpRef, systemKeyboardUp, setKeyboardComing } = keys;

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    activeSessionType,
    isCustomKeyboardVisible,
    setKeyboardIntentionallyHidden,
  ]);

  const handleAddSession = () => {
    navigateToHosts();
  };

  /** Sizes the terminal again once the keyboard or the keys panel moved. */
  const refitActive = () => {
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
  };

  const handleToggleKeyboard = () => {
    if (isCustomKeyboardVisible) {
      setKeyboardComing(true);
      toggleCustomKeyboard();
      setKeyboardIntentionallyHidden(false);
      setTimeout(() => {
        keyboard("focus");
      }, 50);
      refitActive();
    } else {
      toggleCustomKeyboard();
      setKeyboardIntentionallyHidden(false);
      requestAnimationFrame(() => {
        keyboard("blur");
      });
      refitActive();
    }
  };

  // Folding like a laptop puts the keys panel on the bottom half. Opening flat again
  // closes it, unless it was already up before the fold.
  const openedForLaptop = useRef(false);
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

  return {
    handleTabPress,
    handleShortcut,
    stepTab,
    handleTabClose,
    closeConnectionsPanel,
    handleAddSession,
    handleToggleKeyboard,
  };
}
