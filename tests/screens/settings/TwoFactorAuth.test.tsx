import { render, screen } from "@testing-library/react-native";
import TwoFactorAuth from "@/screens/settings/TwoFactorAuth";
import { ConfirmProvider } from "@/ui/Confirm";
import { phoneWindow } from "../../helpers/window";

const mockApi = {
  auth: { getUserInfo: jest.fn(async () => ({ totp_enabled: false })) },
  totp: {},
};
const mockClient = { isPluginApi: () => true };
jest.mock("@/core/accounts", () => ({
  useActiveClient: () => mockClient,
  apiOf: () => mockApi,
}));
jest.mock("@/contexts/ThemeContext", () => ({
  useTheme: () => ({ isDark: true }),
  useThemeColor: () => () => "#000000",
}));
jest.mock("react-native-safe-area-context", () => ({
  ...jest.requireActual("react-native-safe-area-context"),
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock("expo-router", () => ({ useRouter: () => ({ back: jest.fn() }) }));
jest.mock("expo-clipboard", () => ({ setStringAsync: jest.fn() }));
jest.mock("@/utils/toast", () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));

beforeEach(phoneWindow);

test("the page title is not said again in the card", async () => {
  await render(
    <ConfirmProvider>
      <TwoFactorAuth />
    </ConfirmProvider>,
  );
  expect(await screen.findByText("Enable 2FA")).toBeTruthy();
  expect(screen.getAllByText("Two-factor authentication")).toHaveLength(1);
});

test("a status that can't be read does not say 2FA is off", async () => {
  mockApi.auth.getUserInfo.mockRejectedValueOnce(new Error("offline"));
  await render(
    <ConfirmProvider>
      <TwoFactorAuth />
    </ConfirmProvider>,
  );
  expect(
    await screen.findByText("Could not check two-factor authentication"),
  ).toBeTruthy();
  expect(screen.queryByText("Enable 2FA")).toBeNull();
});
