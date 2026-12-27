import { render, screen } from "@testing-library/react-native";
import ShareTarget from "@/screens/share/ShareTarget";

let mockShare: any;
jest.mock("expo-sharing", () => ({ useIncomingShare: () => mockShare }));
jest.mock("@/features/file-manager/FileManager", () => ({
  FileManager: (): null => null,
}));
jest.mock("@/contexts/ThemeContext", () => ({
  useThemeColor: () => (token: string) => token,
}));
jest.mock("@/screens/shell/navigate", () => ({ openTab: jest.fn() }));
jest.mock("@/core/data/hooks", () => ({
  useSessionRepositories: () => ({
    hosts: { list: async (): Promise<[]> => [] },
  }),
  useLiveList: () => ({
    data: [{ id: 1, name: "web-01", ip: "10.0.0.1", port: 22, username: "me" }],
    loading: false,
  }),
}));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock("@/ui/Confirm", () => ({ useConfirm: () => jest.fn() }));
jest.mock("@/utils/hosts", () => ({ isSshHost: () => true }));

const nothing = {
  isResolving: false,
  sharedPayloads: [] as object[],
  resolvedSharedPayloads: [] as object[],
  error: null as Error | null,
  clearSharedPayloads: jest.fn(),
};

test("opened with nothing shared it says so", async () => {
  mockShare = nothing;
  await render(<ShareTarget />);
  expect(screen.getByText("Nothing to send")).toBeTruthy();
});

test("it waits while the shared files are read", async () => {
  mockShare = { ...nothing, isResolving: true, sharedPayloads: [{}] };
  await render(<ShareTarget />);
  expect(screen.queryByText("Nothing to send")).toBeNull();
});

test("shared files ask for a host", async () => {
  mockShare = nothing;
  await render(
    <ShareTarget shared={[{ path: "file:///a", name: "a.txt", size: 10 }]} />,
  );
  expect(screen.getByText("a.txt | 10 B")).toBeTruthy();
  expect(screen.getByText("web-01")).toBeTruthy();
});
