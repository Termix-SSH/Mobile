import {
  sessionBars,
  type SessionBarsInput,
} from "@/screens/sessions/session-bars";
import { keyBarHeight } from "@/features/terminal/keys/compact";
import { TOOL_ROW_HEIGHT } from "@/ui/ToolRow";

const phone: SessionBarsInput = {
  height: 844,
  isLandscape: false,
  isShort: false,
  isIPad: false,
  lastKeyboardHeight: 300,
  keyboardHeight: 0,
  systemKeyboardUp: false,
  keyboardComing: false,
  isCustomKeyboardVisible: false,
  laptopFold: null,
  bottomInset: 34,
  activeIsTerminal: true,
};
const bar = keyBarHeight(false, false);

test("with the keyboard down the key row sits above the home indicator", () => {
  const bars = sessionBars(phone);
  expect(bars.barsOnKeyboard).toBe(false);
  expect(bars.tabBarBottom).toBe(bar + 34);
  expect(bars.marginBottom(false)).toBe(bar + 34 + TOOL_ROW_HEIGHT);
});

test("with the keyboard up the bars ride on it", () => {
  const bars = sessionBars({
    ...phone,
    keyboardHeight: 320,
    systemKeyboardUp: true,
  });
  expect(bars.barsKeyboardHeight).toBe(320);
  expect(bars.tabBarBottom).toBe(bar + 320);
});

test("the bars hold their place while the keyboard is coming", () => {
  const bars = sessionBars({ ...phone, keyboardComing: true });
  expect(bars.barsOnKeyboard).toBe(true);
  expect(bars.tabBarBottom).toBe(bar + bars.customKeyboardHeight);
});

test("the keys panel stands in for the last keyboard", () => {
  const bars = sessionBars({ ...phone, isCustomKeyboardVisible: true });
  expect(bars.customKeyboardHeight).toBe(300);
  expect(bars.tabBarBottom).toBe(300 + bar);
});

test("a tab that is not a terminal only keeps the tab bar", () => {
  const bars = sessionBars({ ...phone, activeIsTerminal: false });
  expect(bars.tabBarBottom).toBe(34);
  expect(bars.marginBottom(true)).toBe(TOOL_ROW_HEIGHT + 34);
});

test("on a laptop fold the terminal gets the top half", () => {
  const bars = sessionBars({
    ...phone,
    laptopFold: { above: 420, below: 400 },
  });
  expect(bars.marginBottom(false)).toBe(420);
  expect(bars.tabBarBottom).toBe(bar + 34);
});
