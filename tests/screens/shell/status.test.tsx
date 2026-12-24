import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { AppState } from "react-native";
import { transferActivity } from "@/core/transfers";
import { isRunning, type Running } from "@/screens/shell/running";
import { StatusBar } from "@/screens/shell/StatusBar";
import { TransferLine } from "@/screens/shell/TransferLine";

const mockSetActive = jest.fn();
const mockOpenTab = jest.fn();
let mockSessions: unknown[] = [];
let mockPath = "/hosts";

jest.mock("expo-router", () => ({ usePathname: () => mockPath }));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 20, left: 0, right: 0 }),
}));
jest.mock("@/contexts/ThemeContext", () => ({
  useThemeColor: () => (token: string) => `token:${token}`,
}));
jest.mock("@/contexts/TerminalSessionsContext", () => ({
  useTerminalSessions: () => ({
    sessions: mockSessions,
    activeSessionId: "s1",
    setActiveSession: mockSetActive,
    removeSession: jest.fn(),
  }),
}));
jest.mock("@/core/sessions/status", () => ({
  ...jest.requireActual("@/core/sessions/status"),
  useSessionStatuses: () => ({ s1: { state: "connected" } }),
}));
jest.mock("@/core/sessions/handles", () => ({
  sessionHandles: { get: () => ({ delay: () => 312 }) },
}));
jest.mock("@/screens/shell/navigate", () => ({
  openTab: (href: string) => mockOpenTab(href),
}));

const NOTHING: Running = {
  connections: [],
  tunnels: [],
  transfers: [],
  sum: null,
};

beforeEach(() => {
  Object.defineProperty(AppState, "currentState", {
    value: "active",
    configurable: true,
  });
  jest.clearAllMocks();
  mockSessions = [];
  mockPath = "/hosts";
});

function queue(sum: { active: number; failed: number }) {
  const clear = jest.fn();
  const stop = transferActivity.register({
    sessionId: "s1",
    hostName: "web",
    subscribe: () => () => {},
    read: () => ({ ...sum, done: 40, total: 100 }),
    cancel: () => {},
    clear,
  });
  return { clear, stop };
}

test("the transfer line is not there while nothing runs", async () => {
  await render(<TransferLine />);
  expect(screen.queryByTestId("transfer-line")).toBeNull();
});

test("a running transfer shows its percent and opens its tab", async () => {
  const { stop } = queue({ active: 2, failed: 0 });
  await render(<TransferLine />);
  await fireEvent.press(screen.getByText("2 files, 40%"));
  expect(mockSetActive).toHaveBeenCalledWith("s1");
  expect(mockOpenTab).toHaveBeenCalledWith("/(tabs)/sessions");
  await act(async () => stop());
  expect(screen.queryByTestId("transfer-line")).toBeNull();
});

test("a failed transfer stays until it is cleared", async () => {
  const { clear, stop } = queue({ active: 0, failed: 1 });
  await render(<TransferLine />);
  expect(screen.getByText("1 transfer failed")).toBeTruthy();
  await fireEvent.press(screen.getByLabelText("Clear failed transfers"));
  expect(clear).toHaveBeenCalled();
  await act(async () => stop());
});

test("the status bar only has what runs", async () => {
  expect(isRunning(NOTHING)).toBe(false);
  const item = { id: "t", label: "db", open: jest.fn(), stop: jest.fn() };
  const running = { ...NOTHING, tunnels: [item] };
  expect(isRunning(running)).toBe(true);
  await render(<StatusBar running={running} />);
  expect(screen.getByText("1 tunnel on")).toBeTruthy();
  expect(screen.queryByText(/connected/)).toBeNull();
});

test("the host in front shows its state and delay, on Sessions only", async () => {
  mockSessions = [{ id: "s1", host: { name: "web", ip: "10.0.0.1" } }];
  const { rerender } = await render(<StatusBar running={NOTHING} />);
  expect(screen.queryByText(/web/)).toBeNull();
  mockPath = "/sessions";
  await rerender(<StatusBar running={{ ...NOTHING }} />);
  expect(await screen.findByText("web | Connected, 312 ms")).toBeTruthy();
});
