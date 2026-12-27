import { useCallback, useEffect, useRef } from "react";
import { Platform } from "react-native";
import {
  addKeyCommandListener,
  setHardwareKeyboardEnabled,
} from "@/modules/hardware-keyboard";
import {
  type TerminalSpecialKeyEvent,
  type TerminalSpecialKeyRecord,
  isDuplicateTerminalSpecialKey,
  makeTerminalSpecialKeyRecord,
  translateCommittedText,
  translateSpecialKeyEvent,
} from "@/features/terminal/keyboard/terminalInputMapping";
import { HIDDEN_INPUT } from "./useSessionKeyboard";
import type { TabRefs } from "./useTabRefs";

// The key row keeps its own sticky modifiers now; typed text gets none.
const NO_MODIFIERS = { ctrl: false, alt: false, shift: false };

/**
 * What the hidden input and hardware keys type into the active terminal. Only
 * the xterm fallback uses them; the native terminal reads the keyboard itself.
 */
export function useTerminalInput({
  tabRefs,
  activeSessionId,
  activeIsTerminal,
  isCustomKeyboardVisible,
  keyboard,
}: {
  tabRefs: TabRefs;
  activeSessionId: string | null;
  activeIsTerminal: boolean;
  isCustomKeyboardVisible: boolean;
  keyboard: (action: "focus" | "blur" | "clear") => void;
}) {
  const compositionActiveRef = useRef(false);
  const lastSpecialKeyRef = useRef<TerminalSpecialKeyRecord | null>(null);

  const getActiveTerminalRef = useCallback(() => {
    return activeSessionId ? tabRefs.current[activeSessionId] : null;
  }, [activeSessionId, tabRefs]);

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

  useEffect(() => {
    // Only the xterm fallback has a hidden input to clear.
    if (HIDDEN_INPUT && activeIsTerminal && !isCustomKeyboardVisible) {
      keyboard("clear");
    }
    compositionActiveRef.current = false;
    lastSpecialKeyRef.current = null;
  }, [activeSessionId, activeIsTerminal, isCustomKeyboardVisible, keyboard]);

  useEffect(() => {
    setHardwareKeyboardEnabled(HIDDEN_INPUT);
    return () => setHardwareKeyboardEnabled(false);
  }, []);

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

  const onCompositionState = (active: boolean) => {
    compositionActiveRef.current = active;
    if (active) {
      lastSpecialKeyRef.current = null;
    }
  };

  return { dispatchCommittedText, dispatchSpecialKey, onCompositionState };
}
