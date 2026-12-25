import { act, render } from "@testing-library/react-native";
import { TerminalView } from "@/features/terminal/TerminalView";
import { toast } from "@/utils/toast";

let mockProps: any;
jest.mock("@/modules/termix-terminal", () => ({
  ...jest.requireActual("@/modules/termix-terminal/src/types"),
  TerminalView: (props: unknown) => {
    mockProps = props;
    return null;
  },
}));
jest.mock("@/contexts/ThemeContext", () => ({
  useThemeColor: () => () => "#000000",
  useTheme: () => ({ isDark: true }),
}));
jest.mock("@/ui/Confirm", () => ({ useConfirm: () => jest.fn() }));
jest.mock("@/utils/toast", () => ({
  toast: { success: jest.fn(), error: jest.fn(), warning: jest.fn() },
}));

const settings = { colors: { background: "#000" }, cursor: {} } as any;

test("copying only says so when text reached the clipboard", async () => {
  await render(
    <TerminalView
      settings={settings}
      onInput={jest.fn()}
      onResize={jest.fn()}
    />,
  );
  await act(async () => mockProps.onCopy("", false));
  expect(toast.success).not.toHaveBeenCalled();
  expect(toast.error).toHaveBeenCalledWith("Could not copy");
  await act(async () => mockProps.onCopy("ls", false));
  expect(toast.success).toHaveBeenCalledWith("Copied");
});
