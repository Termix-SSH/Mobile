import { act, render, screen } from "@testing-library/react-native";
import { Keyboard, Platform, StyleSheet } from "react-native";
import { Sheet, Text } from "@/ui";

jest.mock("@/contexts/ThemeContext", () => ({
  useThemeColor: () => (token: string) => `token:${token}`,
}));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 24, bottom: 24, left: 0, right: 0 }),
}));

type Listener = (e: { endCoordinates: object }) => void;

const realOs = Platform.OS;
let listeners: Record<string, Listener> = {};

beforeEach(() => {
  listeners = {};
  jest.spyOn(Keyboard, "addListener").mockImplementation(((
    name: string,
    fn: Listener,
  ) => {
    listeners[name] = fn;
    return { remove: jest.fn() };
  }) as never);
});

afterEach(() => {
  Platform.OS = realOs;
  jest.restoreAllMocks();
});

const padBottom = () => {
  let node = screen.getByText("Body").parent;
  while (node && !node.props.accessibilityViewIsModal) node = node.parent;
  return StyleSheet.flatten(node!.props.style).paddingBottom;
};

test("on Android the sheet clears the keyboard and the navigation bar under it", async () => {
  Platform.OS = "android";
  await render(
    <Sheet visible onClose={() => {}}>
      <Text>Body</Text>
    </Sheet>,
  );
  expect(padBottom()).toBe(24);
  await act(async () =>
    listeners.keyboardDidShow({ endCoordinates: { height: 300 } }),
  );
  expect(padBottom()).toBe(324);
  await act(async () => listeners.keyboardDidHide({ endCoordinates: {} }));
  expect(padBottom()).toBe(24);
});
