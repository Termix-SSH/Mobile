import { useCallback, useMemo, useRef, type RefObject } from "react";
import type {
  StickyModifierState,
  TerminalKeyTarget,
} from "@/core/features/types";
import type { ModifierState, TerminalViewApi } from "../TerminalView";

/** What the key row and keys panel drive on the native terminal. */
export function useKeyTarget(nativeRef: RefObject<TerminalViewApi | null>) {
  const modifiersRef = useRef<ModifierState>({
    ctrl: "inactive",
    alt: "inactive",
  });
  const modifierListeners = useRef(new Set<() => void>());
  const handleModifiers = useCallback((next: ModifierState) => {
    modifiersRef.current = next;
    modifierListeners.current.forEach((l) => l());
  }, []);

  const keyTarget = useMemo<TerminalKeyTarget>(
    () => ({
      focus: () => {
        nativeRef.current?.focus();
      },
      blur: () => {
        nativeRef.current?.blur();
      },
      sendKey: (name, shift) =>
        nativeRef.current?.sendKey(name as never, shift),
      typeText: (text) => nativeRef.current?.typeText(text),
      paste: (text) => nativeRef.current?.paste(text),
      toggleModifier: (name) => nativeRef.current?.toggleModifier(name),
      modifiers: () =>
        modifiersRef.current as {
          ctrl: StickyModifierState;
          alt: StickyModifierState;
        },
      subscribeModifiers: (listener) => {
        modifierListeners.current.add(listener);
        return () => modifierListeners.current.delete(listener);
      },
    }),
    [],
  );

  return { keyTarget, handleModifiers };
}
