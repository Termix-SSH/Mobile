import { fireEvent, render, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import { registerBuiltInFeatures } from "@/features";
import { ConfirmProvider } from "@/ui";
import Settings from "@/screens/settings/Settings";
import { SettingsScreen } from "@/screens/settings/SettingsScreen";
import { resetStorage } from "../../helpers/http";
import { phoneWindow, tabletWindow } from "../../helpers/window";

jest.mock("@/contexts/ThemeContext", () => ({
  useThemeColor: () => () => "#000000",
  useTheme: () => ({
    look: { theme: "dark", accent: null, server: null },
    setTheme: jest.fn(),
    accent: "#3574f0",
    setAccent: jest.fn(),
  }),
}));
jest.mock("react-native-safe-area-context", () => ({
  ...jest.requireActual("react-native-safe-area-context"),
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: mockReplace }),
  useLocalSearchParams: () => ({}),
  usePathname: () => mockPath,
}));
jest.mock("@/contexts/AppContext", () => ({
  useAppContext: () => ({
    isAuthenticated: false,
    authFlowVisible: false,
    setAuthenticated: jest.fn(),
    openAuthFlow: jest.fn(),
  }),
}));
jest.mock("@/contexts/AppLockContext", () => ({
  useAppLock: () => ({
    enabled: false,
    hasBiometrics: true,
    delayMs: 15000,
    hideInSwitcher: false,
    pinWaitMs: 0,
    setDelayMs: jest.fn(),
    setHideInSwitcher: jest.fn(),
  }),
}));
jest.mock("@/widgets", () => ({
  isWidgetSupported: false,
  DEFAULT_WIDGET_PREFERENCES: {},
  resetWidgets: jest.fn(),
}));
jest.mock("@/modules/termix-session-service", () => ({
  isSessionServiceAvailable: false,
  ignoresBatteryOptimizations: () => true,
  notificationsEnabled: () => true,
  openBatteryOptimizationSettings: jest.fn(),
  openNotificationSettings: jest.fn(),
}));

const mockPush = jest.fn();
const mockReplace = jest.fn();
let mockPath = "/";

beforeAll(() => registerBuiltInFeatures());
beforeEach(phoneWindow);
beforeEach(async () => {
  await resetStorage();
  mockPush.mockClear();
  mockReplace.mockClear();
  mockPath = "/";
});

describe("Settings", () => {
  it("lists the sections", async () => {
    await render(
      <ConfirmProvider>
        <Settings />
      </ConfirmProvider>,
    );
    for (const title of [
      "Accounts and sync",
      "Look",
      "Security",
      "Privacy and usage statistics",
      "About and logs",
    ]) {
      expect(screen.getByText(title)).toBeTruthy();
    }
    expect(screen.queryByText("Sync and proxy")).toBeNull();
  });

  it("filters while you type and opens a result", async () => {
    await render(
      <ConfirmProvider>
        <Settings />
      </ConfirmProvider>,
    );
    await fireEvent.changeText(
      screen.getByLabelText("Search settings"),
      "logs",
    );
    expect(screen.queryByText("Look")).toBeNull();
    await fireEvent.press(screen.getByLabelText("Logs"));
    expect(mockPush).toHaveBeenCalledWith("/tabs/settings/Logs");
  });

  it("says when nothing matches", async () => {
    await render(
      <ConfirmProvider>
        <Settings />
      </ConfirmProvider>,
    );
    await fireEvent.changeText(
      screen.getByLabelText("Search settings"),
      "zzzz",
    );
    expect(screen.getByText("No settings match.")).toBeTruthy();
  });

  it("opens a section's page on a phone, and a single link straight away", async () => {
    await render(
      <ConfirmProvider>
        <Settings />
      </ConfirmProvider>,
    );
    await fireEvent.press(screen.getByText("Look"));
    expect(mockPush).toHaveBeenCalledWith(
      "/tabs/settings/Section?id=appearance",
    );
    await fireEvent.press(screen.getByText("Plugins"));
    expect(mockPush).toHaveBeenCalledWith("/tabs/settings/Plugins");
  });

  it("shows the picked page beside the list on a tablet", async () => {
    await tabletWindow();
    await render(
      <ConfirmProvider>
        <Settings />
      </ConfirmProvider>,
    );
    expect(screen.getByText("Link a server")).toBeTruthy();
    await fireEvent.press(screen.getByText("Look"));
    expect(screen.getByText("Text and layout")).toBeTruthy();
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("keeps the list beside a settings page and swaps the page", async () => {
    await tabletWindow();
    mockPath = "/tabs/settings/Plugins";
    const back = jest.fn();
    await render(
      <SettingsScreen title="Plugins page" onBack={back}>
        <Text>the page</Text>
      </SettingsScreen>,
    );
    expect(screen.getByText("the page")).toBeTruthy();
    // Picked from the list, so there is nothing to go back to.
    expect(screen.queryByLabelText("Back")).toBeNull();
    await fireEvent.press(screen.getByText("Look"));
    expect(mockReplace).toHaveBeenCalledWith(
      "/tabs/settings/Section?id=appearance",
    );
  });

  it("gives a page opened from another one its Back", async () => {
    await tabletWindow();
    mockPath = "/tabs/settings/Sync";
    await render(
      <SettingsScreen title="Sync page" onBack={jest.fn()}>
        <Text>the page</Text>
      </SettingsScreen>,
    );
    expect(screen.getByLabelText("Back")).toBeTruthy();
  });
});
