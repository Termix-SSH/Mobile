import { render, screen } from "@testing-library/react-native";
import UpdateRequired from "@/screens/authentication/UpdateRequired";
import { getLatestGitHubRelease } from "@/core/updates";

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock("@/contexts/ThemeContext", () => ({
  useThemeColor: () => (token: string) => token,
}));
jest.mock("@/contexts/AppContext", () => ({
  useAppContext: () => ({ setShowUpdateScreen: jest.fn() }),
}));
jest.mock("@/core/updates", () => ({ getLatestGitHubRelease: jest.fn() }));

const latest = jest.mocked(getLatestGitHubRelease);

test("the latest version shows with a v", async () => {
  latest.mockResolvedValue({
    version: "9.9.9",
    tagName: "release-9.9.9",
    publishedAt: "",
  } as never);
  await render(<UpdateRequired />);
  expect(await screen.findByText("v9.9.9")).toBeTruthy();
});

test("a release it can't read is just Unknown", async () => {
  latest.mockRejectedValue(new Error("offline"));
  await render(<UpdateRequired />);
  expect(await screen.findByText("Unknown")).toBeTruthy();
});
