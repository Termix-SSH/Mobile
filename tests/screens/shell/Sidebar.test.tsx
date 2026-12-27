import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Sidebar } from "@/screens/shell/Sidebar";
import { resetSidebar, togglePin } from "@/screens/shell/store";

const mockSetActive = jest.fn();
const mockRemove = jest.fn();
const mockOpenHost = jest.fn(async () => true);
const mockOpenTab = jest.fn();
const mockHosts = [
  { id: 1, name: "web", ip: "10.0.0.1", folder: "Work" },
  { id: 2, name: "db", ip: "10.0.0.2", folder: "Work" },
];
let mockSessions: unknown[] = [];

jest.mock("expo-router", () => ({
  router: { navigate: jest.fn() },
  usePathname: () => "/sessions",
}));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 24, bottom: 0, left: 0, right: 0 }),
}));
jest.mock("@/contexts/ThemeContext", () => ({
  useThemeColor: () => (token: string) => `token:${token}`,
}));
jest.mock("@/contexts/TerminalSessionsContext", () => ({
  useTerminalSessions: () => ({
    sessions: mockSessions,
    activeSessionId: "s1",
    setActiveSession: mockSetActive,
    removeSession: mockRemove,
    navigateToSessions: jest.fn(),
  }),
}));
jest.mock("@/core/accounts", () => ({
  useActiveAccount: () => ({ id: "local" }),
}));
jest.mock("@/core/data/hooks", () => ({
  useRepositories: () => ({ hosts: "hosts", hostFolders: "folders" }),
  useLiveList: (repo: string) => ({
    data: repo === "hosts" ? mockHosts : [],
    loading: false,
  }),
}));
jest.mock("@/core/features", () => ({
  features: { sessionTab: (): undefined => undefined },
  useTools: () => [
    { id: "docker", label: "Docker", icon: () => null, tabType: "docker" },
  ],
}));
jest.mock("@/core/status", () => ({
  useHostStatuses: () => ({ 1: "online", 2: "offline" }),
}));
jest.mock("@/screens/hosts/HostActionSheet", () => ({
  HostActionSheet: () => null,
}));
jest.mock("@/screens/hosts/useHostWrites", () => ({
  useHostWrites: () => ({}),
}));
jest.mock("@/screens/tools/HostPicker", () => ({ HostPicker: () => null }));
jest.mock("@/screens/hosts/useOpenHost", () => ({
  useOpenHost: () => mockOpenHost,
}));
jest.mock("@/screens/shell/buttons", () => ({
  AccountButton: () => null,
  Bell: () => null,
}));
jest.mock("@/screens/shell/navigate", () => ({
  openTab: (href: string) => mockOpenTab(href),
}));

beforeEach(() => {
  jest.clearAllMocks();
  resetSidebar();
  mockSessions = [
    {
      id: "s1",
      accountId: "local",
      host: mockHosts[0],
      type: "terminal",
      title: "Shell",
    },
  ];
});

test("a host with an open session goes back to it, another one connects", async () => {
  await render(<Sidebar />);
  await fireEvent.press(screen.getByLabelText("web, online"));
  expect(mockSetActive).toHaveBeenCalledWith("s1");
  expect(mockOpenTab).toHaveBeenCalledWith("/(tabs)/sessions");
  expect(mockOpenHost).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByLabelText("db, offline"));
  expect(mockOpenHost).toHaveBeenCalledWith(mockHosts[1]);
});

test("the x of an open session closes it", async () => {
  await render(<Sidebar />);
  await fireEvent.press(screen.getByLabelText("Close Shell"));
  expect(mockRemove).toHaveBeenCalledWith("s1");
  expect(mockSetActive).not.toHaveBeenCalled();
});

test("folding a folder away keeps its open session in sight", async () => {
  await render(<Sidebar />);
  await fireEvent.press(screen.getByLabelText("Work"));
  expect(screen.queryByLabelText("web, online")).toBeNull();
  expect(screen.getByLabelText("Close Shell")).toBeTruthy();
});

test("a page shows once it is pinned", async () => {
  await render(<Sidebar />);
  expect(screen.getByLabelText("All hosts")).toBeTruthy();
  expect(screen.queryByLabelText("Docker")).toBeNull();
  await act(async () => togglePin("docker"));
  expect(screen.getByLabelText("Docker")).toBeTruthy();
});
