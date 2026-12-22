import React, { useEffect, useRef } from "react";
import { AppState, BackHandler, Keyboard, Platform } from "react-native";
import { useFocusEffect } from "expo-router";
import { isAppLocked } from "@/core/lock";
import { HIDDEN_INPUT, useSessionKeyboard } from "./useSessionKeyboard";
import type { TabRefs } from "./useTabRefs";

/**
 * Gives the keyboard to the right terminal after a tab switch, coming back to
 * the screen or the app, and takes it away on back.
 */
export function useKeyboardFocus({
  tabRefs,
  keys,
  sessionCount,
  sessions,
  activeSessionId,
  activeSessionType,
  activeIsTerminal,
  isCustomKeyboardVisible,
  showConnectionsPanel,
  setShowConnectionsPanel,
  keyboardHeight,
  isKeyboardVisible,
  setLastKeyboardHeight,
  keyboardIntentionallyHiddenRef,
  setKeyboardIntentionallyHidden,
  windowWidth,
  windowHeight,
  customKeyboardHeight,
}: {
  tabRefs: TabRefs;
  keys: ReturnType<typeof useSessionKeyboard>;
  sessionCount: number;
  sessions: unknown;
  activeSessionId: string | null;
  activeSessionType: string | undefined;
  activeIsTerminal: boolean;
  isCustomKeyboardVisible: boolean;
  showConnectionsPanel: boolean;
  setShowConnectionsPanel: (show: boolean) => void;
  keyboardHeight: number;
  isKeyboardVisible: boolean;
  setLastKeyboardHeight: (height: number) => void;
  keyboardIntentionallyHiddenRef: React.RefObject<boolean>;
  setKeyboardIntentionallyHidden: (hidden: boolean) => void;
  windowWidth: number;
  windowHeight: number;
  customKeyboardHeight: number;
}) {
  const { keyboard, keyboardUpRef, activeIsTerminalRef, keysPanelRef } = keys;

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
  const hasSessions = sessionCount > 0;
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
    }, [
      hasSessions,
      keyboard,
      keyboardIntentionallyHiddenRef,
      activeIsTerminalRef,
      keysPanelRef,
    ]),
  );

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextAppState) => {
      // Connections hear about the app state from the session lifecycle.
      if (nextAppState === "active") {
        if (
          sessionCount > 0 &&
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessions, activeSessionType, isCustomKeyboardVisible]);

  useEffect(() => {
    if (Platform.OS === "android" && sessionCount > 0) {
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionCount, isKeyboardVisible, showConnectionsPanel]);

  useEffect(() => {
    if (keyboardHeight > 0) {
      setLastKeyboardHeight(keyboardHeight);
    }
  }, [keyboardHeight, setLastKeyboardHeight]);

  // The native terminal follows its own size; this is a safety net, and the xterm fallback needs it.
  useEffect(() => {
    const activeRef = activeSessionId ? tabRefs.current[activeSessionId] : null;
    const timer = setTimeout(() => activeRef?.current?.fit?.(), 100);
    return () => clearTimeout(timer);
  }, [
    keyboardHeight,
    activeSessionId,
    windowWidth,
    windowHeight,
    isCustomKeyboardVisible,
    customKeyboardHeight,
    tabRefs,
  ]);
}
