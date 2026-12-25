import { act, render, screen } from "@testing-library/react-native";
import { AppState } from "react-native";
import { ConfirmProvider } from "@/ui";
import { FileManager } from "@/features/file-manager/FileManager";
import { resetStorage } from "../../helpers/http";

jest.mock("@/contexts/ThemeContext", () => ({
  useThemeColor: () => () => "#000000",
  useTheme: () => ({ isDark: true }),
}));
jest.mock("react-native-safe-area-context", () => ({
  ...jest.requireActual("react-native-safe-area-context"),
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock("expo-file-system", () =>
  require("../../helpers/fakeFileSystem").fakeFileSystem(),
);
jest.mock("expo-sharing", () => ({ shareAsync: jest.fn() }));
jest.mock("expo-clipboard", () => ({ setStringAsync: jest.fn() }));
jest.mock("expo-document-picker", () => ({ getDocumentAsync: jest.fn() }));

jest.mock("@/core/features/open-check", () => ({
  checkOpen: async () => ({
    attempts: [{ kind: "relay", provides: ["server"], available: true }],
  }),
}));

const mockFiles = {
  connectSSH: jest.fn(async (_sid: string) => ({})),
  keepSSHAlive: jest.fn(async (_sid: string) => ({})),
  disconnectSSH: jest.fn(async (_sid: string) => ({})),
};
const mockClient = { accountId: "s", api: { files: mockFiles } };
jest.mock("@/core/sync", () => ({ isSynced: () => false }));
jest.mock("@/core/accounts/session", () => ({
  useSessionAccountId: () => "s",
  useSessionClient: () => mockClient,
}));
jest.mock("@/core/accounts", () => ({
  useActiveAccount: () => ({ id: "s" }),
  useClient: () => null,
}));
jest.mock("@/features/file-manager/backend/relay", () => ({
  createRelayBackend: () => ({
    kind: "relay",
    home: async () => "/home/u",
    list: async (path: string) => ({
      path,
      files: [{ name: "a.txt", path: `${path}/a.txt`, type: "file", size: 1 }],
    }),
    close: jest.fn(),
  }),
}));

const host = { id: 1, name: "web", ip: "10.0.0.2", port: 22 } as any;

beforeEach(async () => {
  await resetStorage();
  jest.clearAllMocks();
  AppState.currentState = "active";
});
afterEach(() => jest.useRealTimers());

async function open() {
  jest.useFakeTimers();
  const view = await render(
    <ConfirmProvider>
      <FileManager host={host} type="filemanager" isVisible />
    </ConfirmProvider>,
  );
  for (let i = 0; i < 5; i++) {
    await act(async () => {
      await jest.advanceTimersByTimeAsync(10);
    });
  }
  return view;
}

test("the server's session stays open and alive while the files show", async () => {
  const view = await open();
  expect(screen.getByText("a.txt")).toBeTruthy();
  expect(mockFiles.connectSSH).toHaveBeenCalledTimes(1);
  expect(mockFiles.disconnectSSH).not.toHaveBeenCalled();

  await act(async () => {
    await jest.advanceTimersByTimeAsync(61_000);
  });
  expect(mockFiles.keepSSHAlive).toHaveBeenCalledTimes(2);

  await view.unmount();
  const sid = mockFiles.connectSSH.mock.calls[0][0];
  expect(mockFiles.disconnectSSH.mock.calls).toEqual([[sid]]);
});

test("a session the server lost shows it, a network drop does not", async () => {
  await open();
  mockFiles.keepSSHAlive.mockRejectedValueOnce(new Error("Network Error"));
  await act(async () => {
    await jest.advanceTimersByTimeAsync(31_000);
  });
  expect(screen.getByText("a.txt")).toBeTruthy();

  mockFiles.keepSSHAlive.mockRejectedValueOnce(
    Object.assign(new Error("SSH session not found"), { status: 400 }),
  );
  await act(async () => {
    await jest.advanceTimersByTimeAsync(31_000);
  });
  expect(screen.queryByText("a.txt")).toBeNull();
});
