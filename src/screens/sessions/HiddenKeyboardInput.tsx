import type { RefObject } from "react";
import { LINE_WIDTH } from "@/constants/tokens";
import TerminalImeInput, {
  type TerminalImeInputHandle,
} from "@/modules/terminal-ime-input";
import { OFFSCREEN } from "./split";
import type { useTerminalInput } from "./useTerminalInput";
import type { TabRefs } from "./useTabRefs";

/** The keyboard of the xterm fallback: an input nobody sees. */
export function HiddenKeyboardInput({
  inputRef,
  input,
  tabRefs,
  activeSessionId,
  activeIsTerminal,
  isCustomKeyboardVisible,
  keyboard,
  keyboardIntentionallyHiddenRef,
  setKeyboardIntentionallyHidden,
}: {
  inputRef: RefObject<TerminalImeInputHandle | null>;
  input: ReturnType<typeof useTerminalInput>;
  tabRefs: TabRefs;
  activeSessionId: string | null;
  activeIsTerminal: boolean;
  isCustomKeyboardVisible: boolean;
  keyboard: (action: "focus" | "blur" | "clear") => void;
  keyboardIntentionallyHiddenRef: RefObject<boolean>;
  setKeyboardIntentionallyHidden: (hidden: boolean) => void;
}) {
  return (
    <TerminalImeInput
      ref={inputRef}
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
        input.dispatchCommittedText(nativeEvent.text);
      }}
      onSpecialKey={({ nativeEvent }) => {
        input.dispatchSpecialKey(nativeEvent);
      }}
      onCompositionStateChange={({ nativeEvent }) => {
        input.onCompositionState(nativeEvent.active);
      }}
      onImeFocus={() => {
        setKeyboardIntentionallyHidden(false);
      }}
      onImeBlur={() => {
        const activeRef = activeSessionId
          ? tabRefs.current[activeSessionId]
          : null;
        const isDialogOpen = activeRef?.current?.isDialogOpen?.() || false;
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
            const stillNotSelecting = !activeRef?.current?.isSelecting?.();
            if (stillNotSelecting) {
              keyboard("focus");
            }
          });
        }
      }}
    />
  );
}
