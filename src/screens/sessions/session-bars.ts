import { TOOL_ROW_HEIGHT } from "@/ui/ToolRow";
import { keyBarHeight } from "@/features/terminal/keys/compact";
import { getMaxKeyboardHeight } from "@/utils/responsive";
import {
  keyRowUnderCrease,
  laptopKeysHeight,
  sessionBarPlacement,
  type LaptopFold,
} from "./laptop";

export interface SessionBarsInput {
  height: number;
  isLandscape: boolean;
  isShort: boolean;
  isIPad: boolean;
  lastKeyboardHeight: number;
  /** The system keyboard, 0 while it is down. */
  keyboardHeight: number;
  systemKeyboardUp: boolean;
  keyboardComing: boolean;
  isCustomKeyboardVisible: boolean;
  /** Set while the screen is bent like a laptop. */
  laptopFold: LaptopFold | null;
  bottomInset: number;
  activeIsTerminal: boolean;
}

/** Where the key row, the keys panel and the tab bar go under a session. */
export function sessionBars(input: SessionBarsInput) {
  const {
    isLandscape,
    isShort,
    bottomInset,
    keyboardHeight,
    systemKeyboardUp,
    keyboardComing,
    isCustomKeyboardVisible,
    laptopFold,
    activeIsTerminal,
  } = input;
  // The keys panel stands in for the keyboard, capped so a sideways phone keeps some terminal.
  const maxKeyboardHeight = getMaxKeyboardHeight(
    input.height,
    isLandscape,
    input.isIPad,
  );
  const effectiveKeyboardHeight = isLandscape
    ? Math.min(input.lastKeyboardHeight, maxKeyboardHeight)
    : input.lastKeyboardHeight;

  const barHeight = keyBarHeight(isLandscape, isShort);
  // Same as the key row, so the tab bar stays put when the panel swaps with the keyboard.
  const customTabHeight = barHeight;

  const customKeyboardHeight = laptopFold
    ? laptopKeysHeight(laptopFold, customTabHeight, TOOL_ROW_HEIGHT)
    : Math.max(isShort ? 140 : 200, Math.min(effectiveKeyboardHeight, 500));
  // When the system keyboard is dismissed the keyboard bar reserves the
  // home-indicator safe area below its keys. The TabBar floats directly on top
  // of the bar, so it must be lifted by the keys' height PLUS that same
  // reservation - otherwise the reserved space falls between the TabBar and the
  // keys and the TabBar looks bottom-heavy. Keep these two in lockstep.
  const barBottomInset = Math.max(bottomInset, 8);
  const barHeightExtended = barHeight + barBottomInset;

  const barsOnKeyboard = systemKeyboardUp || keyboardComing;
  const barsKeyboardHeight = systemKeyboardUp
    ? keyboardHeight
    : customKeyboardHeight;

  // Laptop fold: the terminal gets the top half, keys go on the bottom half, and the
  // tab bar joins them there when it fits.
  const laptop = activeIsTerminal ? laptopFold : null;
  // The system keyboard there claims the crease, so the key row takes the gap under it.
  const keyRowBottom =
    systemKeyboardUp && !isCustomKeyboardVisible
      ? keyRowUnderCrease(keyboardHeight, barHeight, laptop)
      : null;

  const tabBarOnKeys = () => {
    if (isCustomKeyboardVisible) {
      return customTabHeight + customKeyboardHeight;
    }
    if (keyRowBottom !== null) return keyRowBottom + barHeight;

    return barsOnKeyboard ? barHeight + barsKeyboardHeight : barHeightExtended;
  };

  const tabBarBottom = activeIsTerminal
    ? sessionBarPlacement(tabBarOnKeys(), TOOL_ROW_HEIGHT, laptop).bottom
    : bottomInset;

  return {
    effectiveKeyboardHeight,
    barHeight,
    customTabHeight,
    customKeyboardHeight,
    barBottomInset,
    barHeightExtended,
    barsOnKeyboard,
    barsKeyboardHeight,
    keyRowBottom,
    tabBarBottom,
    /** Room under a tab for the bars. No active tab lays out like a terminal. */
    marginBottom: (isToolTab: boolean) =>
      isToolTab
        ? TOOL_ROW_HEIGHT + bottomInset
        : sessionBarPlacement(tabBarOnKeys(), TOOL_ROW_HEIGHT, laptop).margin,
  };
}

export type SessionBarsLayout = ReturnType<typeof sessionBars>;
