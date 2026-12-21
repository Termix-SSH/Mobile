import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { parseServerPlugins } from "@/core/api/compat/server-features";
import PluginScreen from "@/screens/plugins/PluginScreen";
import { LIST_26_12 } from "../../helpers/plugin-lists";

const mockBack = jest.fn();
let mockParams: Record<string, string> = {};
let mockShown: any = null;
let mockPlugins: any = null;

jest.mock("expo-router", () => ({
  useRouter: () => ({ back: mockBack, canGoBack: () => true }),
  useLocalSearchParams: () => mockParams,
}));
jest.mock("react-native-safe-area-context", () => ({
  ...jest.requireActual("react-native-safe-area-context"),
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock("@/contexts/ThemeContext", () => ({
  useThemeColor: () => () => "#888",
}));
jest.mock("@/contexts/TerminalSessionsContext", () => ({
  useTerminalSessions: () => ({ navigateToSessions: jest.fn() }),
}));
jest.mock("@/core/accounts", () => {
  const client = {
    accountId: "s1",
    subscribe: () => () => {},
    get serverPlugins() {
      return mockPlugins;
    },
  };
  return {
    useAccounts: () => ({ active: { id: "s1" } }),
    useClient: () => client,
  };
});
jest.mock("@/screens/shell/navigate", () => ({ openTab: jest.fn() }));
jest.mock("@/features/plugin-webview/PluginIcon", () => ({
  PluginIcon: () => null,
}));
jest.mock("@/features/plugin-webview/shell", () => ({
  handleShellCall: (deps: any, _call: string, args: any[]) =>
    deps.showView({ view: args[1], data: args[2]?.data }),
}));
jest.mock("@/features/plugin-webview/PluginWebView", () => ({
  PluginWebView: (props: any) => {
    mockShown = props;
    return null;
  },
}));
jest.mock("@/screens/plugins/PluginSettingsView", () => {
  const { Text } = jest.requireActual("react-native");
  return {
    hasPluginSettings: () => true,
    PluginSettingsView: () => <Text>its settings</Text>,
  };
});
jest.mock("@/components/Screen", () => {
  const { Pressable, Text, View } = jest.requireActual("react-native");
  return {
    Screen: ({ onBack, titleNode, children }: any) => (
      <View>
        <Pressable onPress={onBack}>
          <Text>go back</Text>
        </Pressable>
        {titleNode}
        {children}
      </View>
    ),
  };
});

beforeEach(() => {
  mockBack.mockClear();
  mockShown = null;
  mockPlugins = parseServerPlugins(LIST_26_12);
});

test("a page opened from the plugin goes back to where it started", async () => {
  mockParams = { pluginId: "session-sharing" };
  await render(<PluginScreen />);
  expect(mockShown.view).toEqual({ view: "collab" });

  await act(async () =>
    mockShown.onShell("openTab", [null, "collab", { data: { roomId: 1 } }]),
  );
  expect(mockShown.view).toEqual({ view: "collab", data: { roomId: 1 } });

  await fireEvent.press(screen.getByText("go back"));
  expect(mockShown.view).toEqual({ view: "collab" });
  expect(mockBack).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByText("go back"));
  expect(mockBack).toHaveBeenCalled();
});

test("opens the plugin's settings when asked", async () => {
  mockParams = { pluginId: "session-sharing", settings: "1" };
  await render(<PluginScreen />);
  expect(screen.getByText("its settings")).toBeTruthy();
  expect(mockShown).toBeNull();
});

test("a plugin the server lost says so", async () => {
  mockParams = { pluginId: "gone" };
  await render(<PluginScreen />);
  expect(
    screen.getByText("The plugin is not installed on this server."),
  ).toBeTruthy();
});
