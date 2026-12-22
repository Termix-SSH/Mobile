import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { KeyView } from "@/features/terminal/keys/KeyView";
import type { KeyDef } from "@/features/terminal/keys/model";

jest.mock("@/contexts/ThemeContext", () => ({
  useThemeColor: () => () => "#888",
}));

const settings = {
  keySize: "medium",
  hapticFeedback: false,
  keyRepeatInterval: 50,
  keyRepeatInitialDelay: 300,
} as any;
const mods = { ctrl: "inactive", alt: "inactive", shift: "inactive" } as any;
const text = (id: string, label: string, more = {}): KeyDef =>
  ({ id, label, action: { type: "text", text: label }, ...more }) as KeyDef;

test("a plain key presses once", async () => {
  const onPress = jest.fn();
  const def = text("pipe", "|");
  await render(
    <KeyView def={def} mods={mods} settings={settings} onPress={onPress} />,
  );
  const key = screen.getByRole("button", { name: "|" });
  expect(key.props.accessibilityState?.selected).toBeUndefined();
  await fireEvent.press(key);
  expect(onPress.mock.calls).toEqual([[def]]);
});

test("a modifier says when it is held and when it is locked", async () => {
  const ctrl = {
    id: "ctrl",
    label: "Ctrl",
    action: { type: "modifier", name: "ctrl" },
  } as KeyDef;
  const view = (state: string) => (
    <KeyView
      def={ctrl}
      mods={{ ...mods, ctrl: state }}
      settings={settings}
      onPress={jest.fn()}
    />
  );
  const { rerender } = await render(view("inactive"));
  const state = () =>
    screen.getByRole("button", { name: "Ctrl" }).props.accessibilityState;
  expect(state()).toMatchObject({ selected: false });
  await rerender(view("active"));
  expect(state()).toMatchObject({ selected: true });
  expect(screen.queryByTestId("key-locked")).toBeNull();
  await rerender(view("locked"));
  expect(screen.getByTestId("key-locked")).toBeTruthy();
});

test("a repeating key acts on the way down and not again on release", async () => {
  jest.useFakeTimers();
  const onPress = jest.fn();
  const def = {
    id: "arrowLeft",
    label: "Left",
    action: { type: "key", name: "ArrowLeft" },
  } as KeyDef;
  await render(
    <KeyView def={def} mods={mods} settings={settings} onPress={onPress} />,
  );
  const key = screen.getByRole("button", { name: "Left" });
  await fireEvent(key, "pressIn");
  expect(onPress).toHaveBeenCalledTimes(1);
  await act(async () => {
    jest.advanceTimersByTime(600);
  });
  expect(onPress.mock.calls.length).toBeGreaterThan(1);
  const held = onPress.mock.calls.length;
  await fireEvent(key, "pressOut");
  await act(async () => {
    jest.advanceTimersByTime(600);
  });
  expect(onPress).toHaveBeenCalledTimes(held);
  jest.useRealTimers();
});
