import { act, render, screen } from "@testing-library/react-native";
import { useContext, useEffect } from "react";
import { Text } from "react-native";
import { AppShell } from "@/screens/shell/AppShell";
import { resetSidebar, updateSidebar } from "@/screens/shell/store";
import { BottomBarShown, SideBarShown } from "@/ui/bottom-inset";

let mockWin = { width: 390, height: 844 };
let mockKeyboard = false;
const mockRunning = {
  connections: [] as unknown[],
  tunnels: [],
  transfers: [],
  sum: null,
};

jest.mock("@/utils/window-class", () => ({
  ...jest.requireActual("@/utils/window-class"),
  useWindowInfo: () =>
    jest
      .requireActual("@/utils/window-class")
      .windowInfo(mockWin.width, mockWin.height),
}));
jest.mock("expo-router", () => ({
  usePathname: () => "/hosts",
  useGlobalSearchParams: () => ({}),
}));
jest.mock("@/contexts/KeyboardContext", () => ({
  useKeyboard: () => ({ isKeyboardVisible: mockKeyboard }),
}));
jest.mock("@/contexts/TerminalSessionsContext", () => ({
  useTerminalSessions: () => ({ sessions: [] }),
}));
jest.mock("@/screens/shell/running", () => ({
  ...jest.requireActual("@/screens/shell/running"),
  useRunning: () => mockRunning,
}));
function mockPart(name: string) {
  const { Text: T } = jest.requireActual("react-native");
  return <T>{name}</T>;
}
jest.mock("@/screens/shell/Sidebar", () => ({
  Sidebar: () => mockPart("sidebar"),
}));
jest.mock("@/screens/shell/Rail", () => ({ Rail: () => mockPart("rail") }));
jest.mock("@/screens/shell/StatusBar", () => ({
  StatusBar: () => mockPart("status bar"),
}));

const mounted = jest.fn();
function Page() {
  const side = useContext(SideBarShown);
  const bottom = useContext(BottomBarShown);
  useEffect(() => {
    mounted();
  }, []);
  return <Text>{`page ${side} ${bottom}`}</Text>;
}
const page = <Page />;

beforeEach(() => {
  mounted.mockClear();
  resetSidebar();
  mockRunning.connections = [];
  mockKeyboard = false;
});

test("a phone only gets its page", async () => {
  mockWin = { width: 390, height: 844 };
  mockRunning.connections = [{}];
  await render(<AppShell>{page}</AppShell>);
  expect(screen.getByText("page null false")).toBeTruthy();
  expect(screen.queryByText("sidebar")).toBeNull();
  expect(screen.queryByText("status bar")).toBeNull();
});

test("a tablet page never starts over when the shell around it changes", async () => {
  mockWin = { width: 1280, height: 800 };
  const { rerender } = await render(<AppShell>{page}</AppShell>);
  expect(screen.getByText("sidebar")).toBeTruthy();
  expect(screen.queryByText("status bar")).toBeNull();

  mockRunning.connections = [{}];
  await rerender(<AppShell>{page}</AppShell>);
  expect(screen.getByText("status bar")).toBeTruthy();
  expect(screen.getByText("page left true")).toBeTruthy();

  await act(async () => updateSidebar({ hidden: true }));
  expect(screen.getByText("rail")).toBeTruthy();
  expect(screen.queryByText("sidebar")).toBeNull();

  // Turned or folded down to a phone sized window.
  mockWin = { width: 390, height: 844 };
  await rerender(<AppShell>{page}</AppShell>);
  expect(screen.queryByText("rail")).toBeNull();
  expect(mounted).toHaveBeenCalledTimes(1);
});

test("no status bar under the keyboard", async () => {
  mockWin = { width: 1280, height: 800 };
  mockRunning.connections = [{}];
  mockKeyboard = true;
  await render(<AppShell>{page}</AppShell>);
  expect(screen.queryByText("status bar")).toBeNull();
});
