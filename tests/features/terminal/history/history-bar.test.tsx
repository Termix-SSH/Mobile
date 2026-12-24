import { act, fireEvent, render, screen } from "@testing-library/react-native";
import HistoryBar from "@/features/terminal/history/HistoryBar";
import { showToast } from "@/utils/toast";

const mockCommands = Array.from({ length: 500 }, (_, i) => `command ${i}`);
const mockClear = jest.fn(async () => {});
const mockHistory = {
  list: async () => mockCommands,
  clear: () => mockClear(),
  subscribe: () => () => {},
};

jest.mock("@/contexts/ThemeContext", () => ({
  useThemeColor: () => () => "#888",
  useTheme: () => ({ isDark: true }),
}));
jest.mock("@/utils/toast", () => ({
  showToast: { success: jest.fn(), error: jest.fn() },
}));
jest.mock("@/ui/Confirm", () => ({
  useConfirm: () => jest.fn(async () => true),
}));
jest.mock("@/core/data/hooks", () => ({
  useSessionRepositories: () => ({ commandHistory: mockHistory }),
  useLiveList: () => ({ data: mockCommands, loading: false }),
}));

const open = () =>
  render(
    <HistoryBar
      terminalRef={{ current: null }}
      host={{ id: 1, name: "web" } as any}
      onDone={jest.fn()}
    />,
  );

test("only the rows near the screen are drawn", async () => {
  await open();
  const rows = screen.getAllByText(/^command \d+$/);
  expect(rows.length).toBeGreaterThan(0);
  expect(rows.length).toBeLessThan(50);
});

test("a clear that fails says so", async () => {
  mockClear.mockRejectedValueOnce(new Error("The server is gone"));
  await open();
  await act(async () => {
    fireEvent.press(screen.getByText("Clear"));
  });
  expect(showToast.success).not.toHaveBeenCalled();
  expect(showToast.error).toHaveBeenCalled();
});
