import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
} from "@testing-library/react-native";
import { useDeleteCredential } from "@/screens/hosts/useDeleteCredential";
import LoginList from "@/screens/hosts/CredentialListModal";

const mockRemove = jest.fn(async (_id: number) => {});
let mockAnswer = true;
let mockList: any[] = [];
const mockRepos = {
  credentials: {
    list: async () => mockList,
    remove: mockRemove,
    subscribe: () => () => {},
  },
};

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock("@/utils/toast", () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));
jest.mock("@/contexts/ThemeContext", () => ({
  useThemeColor: () => () => "#888",
  useUiColors: () => ({ brand: "#888" }),
  useTheme: () => ({ resolvedTheme: "dark" }),
}));
jest.mock("@/ui/Confirm", () => ({
  useConfirm: () => jest.fn(async () => mockAnswer),
}));
jest.mock("@/core/data/hooks", () => ({ useRepositories: () => mockRepos }));

const login = (id: number, name: string, extra: object = {}) => ({
  id,
  name,
  username: "root",
  authType: "password",
  usageCount: 0,
  ...extra,
});

beforeEach(() => {
  jest.clearAllMocks();
  mockAnswer = true;
  mockList = [login(1, "prod"), login(2, "lab", { authType: "key" })];
});

test("lists saved logins and narrows them by the search", async () => {
  await render(<LoginList visible onClose={jest.fn()} />);
  expect(screen.getByText("prod")).toBeTruthy();
  await fireEvent.changeText(
    screen.getByPlaceholderText("Search credentials"),
    "lab",
  );
  expect(screen.queryByText("prod")).toBeNull();
  expect(screen.getByText("lab")).toBeTruthy();
});

test("deleting asks first", async () => {
  const { result } = await renderHook(() => useDeleteCredential());
  mockAnswer = false;
  await act(async () => {
    expect(await result.current(login(1, "prod") as any)).toBe(false);
  });
  expect(mockRemove).not.toHaveBeenCalled();
  mockAnswer = true;
  await act(async () => {
    expect(await result.current(login(1, "prod") as any)).toBe(true);
  });
  expect(mockRemove).toHaveBeenCalledWith(1);
});
