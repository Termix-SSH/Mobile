import { Text } from "react-native";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { SideList } from "@/screens/sessions/SideList";

let mockLists: any[] = [];

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock("@/contexts/ThemeContext", () => ({
  useThemeColor: () => () => "#888",
  useUiColors: () => ({ brand: "#888" }),
  useTheme: () => ({ resolvedTheme: "dark" }),
}));
jest.mock("@/contexts/KeyboardContext", () => ({
  useKeyboard: () => ({ keyboardHeight: 0, isKeyboardVisible: false }),
}));
jest.mock("@/core/features", () => ({ useSideLists: () => mockLists }));

const list = (id: string, label: string) => ({
  id,
  label,
  icon: () => null,
  component: ({ onDone }: any) => (
    <Text onPress={onDone}>{`${label} body`}</Text>
  ),
});
const base = { terminalRef: { current: null }, onOpen: jest.fn() };

beforeEach(() => {
  mockLists = [list("snippets", "Snippets"), list("history", "History")];
});

test("shows the open list, switches by tab and closes after a pick", async () => {
  const onOpen = jest.fn();
  const onClose = jest.fn();
  await render(
    <SideList {...base} open="snippets" onOpen={onOpen} onClose={onClose} />,
  );
  expect(screen.getByText("Snippets and history")).toBeTruthy();
  await fireEvent.press(screen.getByText("History"));
  expect(onOpen).toHaveBeenCalledWith("history");
  await fireEvent.press(screen.getByText("Snippets body"));
  expect(onClose).toHaveBeenCalled();
});

test("a single list needs no tabs, and none open shows nothing", async () => {
  mockLists = [list("snippets", "Snippets")];
  const { rerender } = await render(
    <SideList {...base} open="snippets" onClose={jest.fn()} />,
  );
  expect(screen.queryByText("Snippets and history")).toBeNull();
  expect(screen.getByText("Snippets body")).toBeTruthy();
  await rerender(<SideList {...base} open={null} onClose={jest.fn()} />);
  expect(screen.queryByText("Snippets body")).toBeNull();
});
