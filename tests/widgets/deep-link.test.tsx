import { act, renderHook } from "@testing-library/react-native";
import { openTab } from "@/screens/shell/navigate";
import {
  openWidgetLink,
  parseWidgetLink,
  useWidgetDeepLink,
} from "@/widgets/useWidgetDeepLink";

const lock = { enabled: true, locked: true };
const mockTabs = {
  sessions: [{ id: "ssh:1" }],
  navigateToSessions: jest.fn(async () => {}),
  setActiveSession: jest.fn(),
};
const mockRepos = {
  hosts: {
    list: async () => [{ id: 4, name: "nas" }],
    get: async (id: number) => (id === 4 ? { id: 4, name: "nas" } : null),
  },
};
jest.mock("expo-router", () => ({
  router: { push: jest.fn() },
  useRootNavigationState: () => ({ key: "root" }),
}));
jest.mock("@/contexts/AppContext", () => ({
  useAppContext: () => ({ isAuthenticated: true }),
}));
jest.mock("@/contexts/AppLockContext", () => ({
  useAppLock: () => ({ ...lock }),
}));
jest.mock("@/contexts/TerminalSessionsContext", () => ({
  useTerminalSessions: () => mockTabs,
}));
jest.mock("@/core/data/hooks", () => ({ useRepositories: () => mockRepos }));
jest.mock("@/screens/shell/navigate", () => ({ openTab: jest.fn() }));
jest.mock("@/utils/toast", () => ({ toast: { error: jest.fn() } }));

const HOST = "termix-mobile://widget/connect?hostId=4&type=terminal";

beforeEach(() => {
  jest.clearAllMocks();
  lock.locked = true;
});

test("a link that comes while App Lock is on waits for the unlock", async () => {
  const hook = await renderHook(() => useWidgetDeepLink());
  await act(async () => openWidgetLink(HOST));
  expect(mockTabs.navigateToSessions).not.toHaveBeenCalled();
  lock.locked = false;
  await act(async () => hook.rerender({}));
  expect(mockTabs.navigateToSessions).toHaveBeenCalledTimes(1);
  expect((mockTabs.navigateToSessions.mock.calls as any)[0][0].name).toBe(
    "nas",
  );
});

test("a tap on the Live Activity goes to that tab", async () => {
  lock.locked = false;
  await renderHook(() => useWidgetDeepLink());
  await act(async () =>
    openWidgetLink("termix-mobile://widget/session?id=ssh%3A1"),
  );
  expect(mockTabs.setActiveSession).toHaveBeenCalledWith("ssh:1");
  expect(openTab).toHaveBeenCalledWith("/(tabs)/sessions");
});

test("session links take only a plain id", () => {
  expect(parseWidgetLink("termix-mobile://widget/session?id=a-1")).toEqual({
    action: "session",
    sessionId: "a-1",
    type: "terminal",
  });
  expect(parseWidgetLink("termix-mobile://widget/session")).toBeNull();
  expect(
    parseWidgetLink("termix-mobile://widget/session?id=../x y"),
  ).toBeNull();
});
