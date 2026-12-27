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
  activeSessionId,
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
  activeSessionId: string | null;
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

  // Coming back to Sessions or to the app on it: leaving took the keyboard
  // away, so give it back.
  const hasSessions = sessionCount > 0;
  useFocusEffect(
    React.useCallback(() => {
      if (!hasSessions) return;
      let timer: ReturnType<typeof setTimeout>;
      const focusIn = (ms: number) => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          if (
            activeIsTerminalRef.current &&
            !keysPanelRef.current &&
            !keyboardIntentionallyHiddenRef.current
          ) {
            keyboard("focus");
          }
        }, ms);
      };
      focusIn(250);
      const sub = AppState.addEventListener("change", (state) => {
        if (state === "active") focusIn(500);
      });
      return () => {
        clearTimeout(timer);
        sub.remove();
      };
    }, [
      hasSessions,
      keyboard,
      keyboardIntentionallyHiddenRef,
      activeIsTerminalRef,
      keysPanelRef,
    ]),
  );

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
