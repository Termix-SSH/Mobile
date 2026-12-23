import { act, fireEvent, render, screen } from "@testing-library/react-native";
import HostEditor from "@/screens/hosts/editor/HostEditor";

const mockCreate = jest.fn(async (p: any) => ({ id: 9, ...p }));
const mockOpenHost = jest.fn(async () => true);
const mockRemove = jest.fn(async () => true);
let mockWide = false;
const mockRepos = {
  credentials: { list: async () => [], get: async () => null },
  hosts: { list: async () => [], get: async () => null, create: mockCreate },
  hostDefaults: undefined as any,
};

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock("@/utils/toast", () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));
jest.mock("@/utils/window-class", () => ({
  useWindowInfo: () => ({ isWide: mockWide }),
}));
jest.mock("@/contexts/ThemeContext", () => ({
  useThemeColor: () => () => "#888",
  useTheme: () => ({ isDark: true }),
}));
jest.mock("@/ui/Confirm", () => ({
  useConfirm: () => jest.fn(async () => true),
}));
jest.mock("@/core/data/hooks", () => ({ useRepositories: () => mockRepos }));
jest.mock("@/core/accounts", () => ({
  useActiveAccount: () => ({ id: "a", kind: "local" }),
}));
jest.mock("@/core/hosts/defaults/form", () => ({
  formDefaults: () => ({ port: 2022 }),
}));
jest.mock("@/core/features", () => ({
  useHostEditorSections: () => [],
  useHostToggles: () => [],
  useFeatureContext: () => ({ client: null }),
}));
jest.mock("@/screens/hosts/useOpenHost", () => ({
  useOpenHost: () => mockOpenHost,
}));
jest.mock("@/screens/hosts/useHostWrites", () => ({
  useHostWrites: () => ({ remove: mockRemove }),
}));

const onSaved = jest.fn();
const open = (host: any = null) =>
  render(
    <HostEditor visible host={host} onClose={jest.fn()} onSaved={onSaved} />,
  );

beforeEach(() => {
  jest.clearAllMocks();
  mockWide = false;
});

test("errors show under their fields only after a save was tried", async () => {
  await open();
  expect(screen.queryByText("Enter the host's address")).toBeNull();
  await act(async () => {
    fireEvent.press(screen.getByText("Save"));
  });
  expect(screen.getByText("Enter the host's address")).toBeTruthy();
  expect(screen.getByText(/^Fix \d+ problems?$/)).toBeTruthy();
  expect(mockCreate).not.toHaveBeenCalled();
});

test("a new host has no delete, a saved one does", async () => {
  await open();
  expect(screen.queryByText("Delete")).toBeNull();
  await screen.unmount();
  await open({ id: 1, name: "web", ip: "10.0.0.1", port: 22, tags: [] });
  await act(async () => {
    fireEvent.press(screen.getByText("Delete"));
  });
  expect(mockRemove).toHaveBeenCalled();
});

test("a tablet shows one section picked from the list", async () => {
  mockWide = true;
  await open();
  expect(screen.queryByText("Jump hosts")).toBeNull();
  await fireEvent.press(screen.getByLabelText("SSH"));
  expect(screen.getAllByText("Jump hosts").length).toBeGreaterThan(0);
});

test("a port a link names wins over the default one", async () => {
  mockRepos.hostDefaults = { index: async () => ({}) };
  await render(
    <HostEditor
      visible
      host={null}
      draft={{ ip: "new.lan", port: 22 }}
      onClose={jest.fn()}
      onSaved={onSaved}
    />,
  );
  mockRepos.hostDefaults = undefined;
  expect(screen.getByDisplayValue("new.lan")).toBeTruthy();
  expect(screen.getByDisplayValue("22")).toBeTruthy();
  expect(screen.queryByDisplayValue("2022")).toBeNull();
  expect(mockCreate).not.toHaveBeenCalled();
});
