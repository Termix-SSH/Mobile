import { act, fireEvent, render, screen } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { SystemControl } from "@/screens/settings/controls/SystemControl";
import {
  allowSnippet,
  loadSystemPreferences,
} from "@/widgets/system-preferences";

const lock = { enabled: false };
const snippet = { id: 5, name: "Uptime", content: "uptime" };
const mockRepos = { snippets: { list: async () => [snippet] } };
jest.mock("@/contexts/AppLockContext", () => ({
  useAppLock: () => ({ ...lock }),
}));
jest.mock("@/core/data/hooks", () => ({ useRepositories: () => mockRepos }));
jest.mock("@/contexts/ThemeContext", () => ({
  useThemeColor: () => () => "#888",
  useTheme: () => ({ isDark: true }),
}));

beforeEach(async () => {
  lock.enabled = false;
  await AsyncStorage.clear();
});

test("the switches save, and names with App Lock only show with it on", async () => {
  const view = await render(<SystemControl />);
  expect(screen.queryByLabelText("Host names with App Lock on")).toBeNull();
  await fireEvent.press(screen.getByLabelText("Hosts in search"));
  await fireEvent.press(screen.getByLabelText("Live Activity"));
  await act(async () => {});
  expect(await loadSystemPreferences()).toMatchObject({
    spotlight: false,
    liveActivity: false,
    namesWithLock: false,
  });
  lock.enabled = true;
  await view.rerender(<SystemControl />);
  await fireEvent.press(screen.getByLabelText("Host names with App Lock on"));
  await act(async () => {});
  expect((await loadSystemPreferences()).namesWithLock).toBe(true);
});

test("an allowed snippet can be asked about again", async () => {
  await allowSnippet(snippet as never, true);
  await render(<SystemControl />);
  await act(async () => {});
  expect(screen.getByText("Uptime")).toBeTruthy();
  await fireEvent.press(screen.getByText("Ask again"));
  await act(async () => {});
  expect(screen.queryByText("Uptime")).toBeNull();
  expect((await loadSystemPreferences()).allowedSnippets).toEqual({});
});
