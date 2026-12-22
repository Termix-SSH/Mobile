import { render, screen } from "@testing-library/react-native";
import RunHistory from "@/features/operations/RunHistory";
import { showcaseOperationsClient } from "@/showcase/operations";
import { phoneWindow } from "../../helpers/window";

jest.mock("@/contexts/ThemeContext", () => ({
  useThemeColor: () => (token: string) => token,
}));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock("expo-router", () => ({
  useRouter: () => ({ back: jest.fn(), push: jest.fn() }),
  useLocalSearchParams: () => ({}),
}));
jest.mock("@/core/data/hooks", () => {
  const repos = { hosts: { list: async () => [], get: async () => null } };
  return { useRepositories: () => repos };
});
jest.mock("@/features/operations/api", () => ({
  ...jest.requireActual("@/features/operations/api"),
  useOperationsClient: () =>
    jest.requireActual("@/showcase/operations").showcaseOperationsClient,
}));
jest.mock("@/ui/Confirm", () => ({ useConfirm: () => jest.fn() }));

test("lists what ran with its result", async () => {
  expect(showcaseOperationsClient.accountId).toBe("showcase");
  await render(<RunHistory />);
  expect((await screen.findAllByText(/web-01/)).length).toBeGreaterThan(0);
});

test("a long result wraps instead of being cut", async () => {
  await render(<RunHistory />);
  const [result] = await screen.findAllByText("Waiting for a person");
  expect(result.props.numberOfLines).toBeGreaterThan(1);
});

test("on a phone the host, result and time wrap instead of being cut", async () => {
  await phoneWindow();
  await render(<RunHistory />);
  const line = await screen.findByText(/nas \| Waiting for a person \| /);
  expect(line.props.numberOfLines).toBe(2);
});
