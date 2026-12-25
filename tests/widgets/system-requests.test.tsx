import { act, fireEvent, render, screen } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { SystemRequests } from "@/widgets/SystemRequests";
import {
  finishSystemRequest,
  takeSystemRequests,
} from "@/modules/termix-widgets";
import { runOnHost } from "@/features/snippets/run-hosts";
import { openWidgetLink } from "@/widgets/useWidgetDeepLink";
import { loadSystemPreferences } from "@/widgets/system-preferences";

const lock = { enabled: false, locked: false, open: true };
let wake = () => {};
jest.mock("@/modules/termix-widgets", () => ({
  takeSystemRequests: jest.fn(() => []),
  finishSystemRequest: jest.fn(),
  addSystemRequestListener: (cb: () => void) => {
    wake = cb;
    return () => {};
  },
}));
jest.mock("expo-router", () => ({
  useRootNavigationState: () => ({ key: "root" }),
}));
jest.mock("@/contexts/AppContext", () => ({
  useAppContext: () => ({
    isAuthenticated: true,
    authFlowVisible: false,
    welcomeVisible: false,
  }),
}));
jest.mock("@/contexts/AppLockContext", () => ({
  useAppLock: () => ({ ...lock }),
}));
jest.mock("@/contexts/ThemeContext", () => ({
  useThemeColor: () => () => "#888",
  useTheme: () => ({ isDark: true }),
}));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
const snippets: Record<number, any> = {
  5: { id: 5, name: "Uptime", content: "uptime -p" },
  // Allowed for good by one test, so each one that asks has its own.
  8: { id: 8, name: "Disk", content: "df -h" },
  9: { id: 9, name: "Users", content: "who" },
  6: { id: 6, name: "Asks", content: "echo ${INPUT_1:Name}" },
};
const mockRepos = {
  snippets: { get: async (id: number) => snippets[id] ?? null },
  hosts: { list: async () => [{ id: 1, name: "nas", ip: "10.0.0.1" }] },
};
jest.mock("@/core/data/hooks", () => ({ useRepositories: () => mockRepos }));
jest.mock("@/features/snippets/run-hosts", () => ({
  accountBackend: () => ({}),
  runOnHost: jest.fn(async () => ({ ok: true, output: "up 3 days\n" })),
}));
jest.mock("@/widgets/useWidgetDeepLink", () => ({ openWidgetLink: jest.fn() }));
jest.mock("@/utils/toast", () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));

const take = takeSystemRequests as jest.Mock;
const finish = finishSystemRequest as jest.Mock;
let seq = 0;
const ask = async (over: object = {}) => {
  const id = `r${++seq}`;
  take.mockReturnValueOnce([
    { id, kind: "run", hostId: 1, snippetId: 5, at: Date.now(), ...over },
  ]);
  await act(async () => wake());
  return id;
};

beforeEach(async () => {
  jest.clearAllMocks();
  take.mockReturnValue([]);
  lock.enabled = false;
  lock.locked = false;
  lock.open = true;
  await AsyncStorage.clear();
});

test("asks first, runs on a yes and gives the output back", async () => {
  await render(<SystemRequests />);
  const id = await ask();
  expect(runOnHost).not.toHaveBeenCalled();
  expect(screen.getByText("A shortcut wants to run it on nas.")).toBeTruthy();
  expect(screen.getByText("uptime -p")).toBeTruthy();
  await fireEvent.press(screen.getByText("Run once"));
  expect(runOnHost).toHaveBeenCalledTimes(1);
  expect(finish).toHaveBeenCalledWith(id, {
    ok: true,
    output: "up 3 days\n",
    error: undefined,
  });
  expect(screen.queryByText("Run once")).toBeNull();
});

test("a no runs nothing and tells the shortcut", async () => {
  await render(<SystemRequests />);
  const id = await ask();
  await fireEvent.press(screen.getByText("Don't run"));
  expect(runOnHost).not.toHaveBeenCalled();
  expect(finish).toHaveBeenCalledWith(
    id,
    expect.objectContaining({ ok: false, error: "It was not allowed to run." }),
  );
});

test("waits for App Lock, also for an allowed snippet", async () => {
  const view = await render(<SystemRequests />);
  await ask();
  await fireEvent.press(screen.getByText("Always run this snippet"));
  expect(Object.keys((await loadSystemPreferences()).allowedSnippets)).toEqual([
    "5",
  ]);
  expect(runOnHost).toHaveBeenCalledTimes(1);

  lock.enabled = true;
  lock.locked = true;
  lock.open = false;
  await view.rerender(<SystemRequests />);
  await ask();
  expect(runOnHost).toHaveBeenCalledTimes(1);
  lock.locked = false;
  lock.open = true;
  await view.rerender(<SystemRequests />);
  // Allowed before, so no question this time.
  expect(runOnHost).toHaveBeenCalledTimes(2);
  expect(screen.queryByText("Run once")).toBeNull();
});

test("an allowed snippet waits until the lock has decided", async () => {
  const view = await render(<SystemRequests />);
  await ask({ snippetId: 8 });
  await fireEvent.press(screen.getByText("Always run this snippet"));
  expect(runOnHost).toHaveBeenCalledTimes(1);
  // Coming back from the background: not locked yet, but about to be.
  lock.enabled = true;
  lock.open = false;
  await act(async () => view.rerender(<SystemRequests />));
  await ask({ snippetId: 8 });
  expect(runOnHost).toHaveBeenCalledTimes(1);
});

test("pulling Control Center over the question keeps it", async () => {
  const view = await render(<SystemRequests />);
  await ask({ snippetId: 9 });
  lock.open = false;
  await act(async () => view.rerender(<SystemRequests />));
  expect(screen.getByText("Run once")).toBeTruthy();
});

test("locking the app takes the question away unanswered", async () => {
  const view = await render(<SystemRequests />);
  snippets[7] = { id: 7, name: "Reboot", content: "reboot" };
  const id = await ask({ snippetId: 7 });
  expect(screen.getByText("reboot")).toBeTruthy();
  lock.enabled = true;
  lock.locked = true;
  lock.open = false;
  await act(async () => view.rerender(<SystemRequests />));
  expect(screen.queryByText("reboot")).toBeNull();
  expect(runOnHost).not.toHaveBeenCalled();
  expect(finish).toHaveBeenCalledWith(
    id,
    expect.objectContaining({ ok: false }),
  );
});

test("refuses gone hosts and snippets, ones with values, and old requests", async () => {
  await render(<SystemRequests />);
  await ask({ hostId: 9 });
  await ask({ snippetId: 99 });
  await ask({ snippetId: 6 });
  expect(finish.mock.calls.map((c) => c[1].error)).toEqual([
    "That host no longer exists.",
    "That snippet no longer exists.",
    "This snippet asks for values. Run it in Termix instead.",
  ]);
  await ask({ at: Date.now() - 10 * 60_000 });
  expect(finish).toHaveBeenCalledTimes(3);
  expect(runOnHost).not.toHaveBeenCalled();
});

test("a connect opens the chosen host like a widget does", async () => {
  await render(<SystemRequests />);
  await ask({ kind: "connect", hostId: 1, snippetId: undefined });
  expect(openWidgetLink).toHaveBeenCalledWith(
    "termix-mobile://widget/connect?hostId=1&type=terminal",
  );
});
