import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { runOnHost } from "@/features/snippets/run-hosts";
import type { Snippet } from "@/types";
import { toast } from "@/utils/toast";
import { RunSnippetSheet } from "@/widgets/RunSnippetSheet";

jest.mock("@/contexts/ThemeContext", () => ({
  useThemeColor: () => () => "#888",
  useTheme: () => ({ isDark: true }),
}));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
const mockRepos = {
  hosts: { list: async () => [{ id: 1, name: "nas", ip: "10.0.0.1" }] },
};
jest.mock("@/core/data/hooks", () => ({ useRepositories: () => mockRepos }));
jest.mock("@/features/snippets/run-hosts", () => ({
  accountBackend: () => ({}),
  runOnHost: jest.fn(),
}));
jest.mock("@/utils/toast", () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));

const run = runOnHost as jest.Mock;
const snippet = { id: 5, name: "Uptime", content: "uptime" } as Snippet;

async function tapNas(of: Snippet) {
  const onClose = jest.fn();
  await render(<RunSnippetSheet snippet={of} onClose={onClose} />);
  await act(async () => {});
  await act(async () => {
    fireEvent.press(screen.getByText("nas"));
  });
  return onClose;
}

beforeEach(() => jest.clearAllMocks());

test("runs the way the app does and shows the first line", async () => {
  run.mockResolvedValue({ ok: true, via: "phone", output: "up 3 days\nx" });
  const onClose = await tapNas(snippet);
  expect(run.mock.calls[0].slice(1)).toEqual([
    snippet,
    { id: 1, name: "nas", ip: "10.0.0.1" },
  ]);
  expect((toast.success as jest.Mock).mock.calls[0][0]).toContain("up 3 days");
  expect(onClose).toHaveBeenCalled();
});

test("a host it can't reach keeps the sheet open for another one", async () => {
  run.mockResolvedValue({ ok: false, output: "", error: "no route" });
  const onClose = await tapNas(snippet);
  expect(toast.error).toHaveBeenCalledWith("no route");
  expect(onClose).not.toHaveBeenCalled();
});

test("a snippet that asks for values does not run", async () => {
  await tapNas({ ...snippet, content: "echo ${INPUT_1:Name}" });
  expect(run).not.toHaveBeenCalled();
  expect(toast.error).toHaveBeenCalled();
});
