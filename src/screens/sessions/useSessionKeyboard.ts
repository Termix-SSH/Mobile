import { useCallback, useEffect, useRef, useState } from "react";
import { Keyboard, TextInput } from "react-native";
import { features } from "@/core/features";
import { isAppLocked, onAppUnlocked } from "@/core/lock";
import { XTERM_FALLBACK } from "@/features/terminal/fallback";
import {
  callImeInput,
  type TerminalImeInputHandle,
} from "@/modules/terminal-ime-input";
import { SHOWCASE } from "@/showcase/enabled";
import type { TabRefs } from "./useTabRefs";

// The native terminal reads the keyboard itself; the hidden input is for the xterm fallback.
export const HIDDEN_INPUT = XTERM_FALLBACK;

/**
 * The keyboard of the active terminal: showing and hiding it, whether it is
 * up, and how the keys panel trades places with it.
 */
export function useSessionKeyboard({
  tabRefs,
  activeSessionId,
  activeSessionType,
  activeIsTerminal,
  keyboardHeight,
  isKeyboardVisible,
  isCustomKeyboardVisible,
  toggleCustomKeyboard,
  keyboardIntentionallyHiddenRef,
  setKeyboardIntentionallyHidden,
}: {
  tabRefs: TabRefs;
  activeSessionId: string | null;
  activeSessionType: string | undefined;
  activeIsTerminal: boolean;
  keyboardHeight: number;
  isKeyboardVisible: boolean;
  isCustomKeyboardVisible: boolean;
  toggleCustomKeyboard: () => void;
  keyboardIntentionallyHiddenRef: React.RefObject<boolean>;
  setKeyboardIntentionallyHidden: (hidden: boolean) => void;
}) {
  const hiddenInputRef = useRef<TerminalImeInputHandle | null>(null);

  // Timers fire after the tab changed, so they read the active tab from here.
  const activeIdRef = useRef(activeSessionId);
  useEffect(() => {
    activeIdRef.current = activeSessionId;
  }, [activeSessionId]);

  /** Shows or hides the keyboard on the active terminal. */
  const keyboard = useCallback(
    (action: "focus" | "blur" | "clear") => {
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
    },
    [tabRefs],
  );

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
    [
      activeIsTerminal,
      isCustomKeyboardVisible,
      keyboard,
      keyboardIntentionallyHiddenRef,
    ],
  );

  const [isRdpKeyboardOpen, setIsRdpKeyboardOpen] = useState(false);

  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", () => {
      if (features.sessionHas(activeSessionType, "own-keyboard"))
        setIsRdpKeyboardOpen(true);
    });
    const hide = Keyboard.addListener("keyboardDidHide", () =>
      setIsRdpKeyboardOpen(false),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, [activeSessionType]);

  // The bars sit on the real keyboard. Opened by a tap on the terminal, it still lifts them.
  const systemKeyboardUp = isKeyboardVisible && keyboardHeight > 0;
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
    tabRefs,
  ]);

  return {
    keyboard,
    hiddenInputRef,
    activeIdRef,
    activeIsTerminalRef,
    keyboardUpRef,
    keysPanelRef,
    systemKeyboardUp,
    keyboardComing,
    setKeyboardComing,
    isRdpKeyboardOpen,
  };
}
