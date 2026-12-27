import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { getUiPrefs, resetUiPrefs, setUiPrefs } from "@/core/ui-prefs";
import { KeepScreenOn } from "@/screens/sessions/KeepScreenOn";
import { KeepScreenOnControl } from "@/screens/settings/controls/MiscControls";

const mockHeld = new Set<string>();
let mockSessions: unknown[] = [];

jest.mock("expo-keep-awake", () => ({
  activateKeepAwakeAsync: async (tag: string) => void mockHeld.add(tag),
  deactivateKeepAwake: async (tag: string) => void mockHeld.delete(tag),
}));
jest.mock("@/contexts/TerminalSessionsContext", () => ({
  useTerminalSessions: () => ({ sessions: mockSessions }),
}));
jest.mock("@/contexts/ThemeContext", () => ({
  useThemeColor: () => (token: string) => token,
}));

beforeEach(() => {
  mockHeld.clear();
  mockSessions = [];
  resetUiPrefs();
});

test("holds the screen only while the setting is on and a session is open", async () => {
  mockSessions = [{}];
  const view = await render(<KeepScreenOn />);
  expect(mockHeld.size).toBe(0);
  await act(async () => setUiPrefs({ keepScreenOn: true }));
  expect(mockHeld.size).toBe(1);
  mockSessions = [];
  await view.rerender(<KeepScreenOn />);
  expect(mockHeld.size).toBe(0);
  mockSessions = [{}, {}];
  await view.rerender(<KeepScreenOn />);
  expect(mockHeld.size).toBe(1);
  await view.unmount();
  expect(mockHeld.size).toBe(0);
});

test("the setting is off until it is turned on", async () => {
  await render(<KeepScreenOnControl />);
  await fireEvent.press(screen.getByLabelText("Keep the screen on"));
  expect(getUiPrefs().keepScreenOn).toBe(true);
});
