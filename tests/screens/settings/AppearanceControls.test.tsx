import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import * as SystemUI from "expo-system-ui";
import { BUILTIN_THEMES } from "@/constants/theme";
import { THEME_LABELS } from "@/constants/theme-labels";
import {
  ThemeProvider,
  useTheme,
  useThemeColor,
} from "@/contexts/ThemeContext";
import { accounts, LOCAL_ACCOUNT_ID } from "@/core/accounts";
import {
  getLookState,
  refreshServerLook,
  resetLook,
  THEME_ACCENT,
} from "@/core/look/look-store";
import {
  AccentControl,
  ThemeControl,
} from "@/screens/settings/controls/AppearanceControls";
import { republishWithPreferences } from "@/widgets";
import { fakeServer, resetStorage } from "../../helpers/http";

jest.mock("expo-system-ui", () => ({
  setBackgroundColorAsync: jest.fn(async () => {}),
}));
jest.mock("@/widgets", () => ({ republishWithPreferences: jest.fn() }));

function Shown() {
  const { appTheme, accent, isDark } = useTheme();
  const color = useThemeColor();
  return (
    <>
      <Text testID="theme">{`${appTheme.id} ${accent} ${isDark}`}</Text>
      <Text testID="color">{`${color("accent", 0.5)} ${color("nope")}`}</Text>
    </>
  );
}

async function show() {
  await render(
    <ThemeProvider>
      <ThemeControl />
      <AccentControl />
      <Shown />
    </ThemeProvider>,
  );
  await act(async () => {
    await new Promise((r) => setTimeout(r, 20));
  });
}

const theme = () => screen.getByTestId("theme").props.children as string;
const selected = (name: string) =>
  screen.getByRole("button", { name }).props.accessibilityState?.selected;

beforeEach(async () => {
  await resetStorage();
  await accounts.init();
  await accounts.setActive(LOCAL_ACCOUNT_ID);
  for (const a of accounts.list())
    if (a.kind === "server") await accounts.remove(a.id);
  resetLook();
  jest.clearAllMocks();
});

test("every theme is listed and a tap picks and saves it", async () => {
  await show();
  for (const label of Object.values(THEME_LABELS))
    expect(screen.getByRole("button", { name: label })).toBeTruthy();
  expect(selected("System")).toBe(true);
  expect(screen.queryByText(/^Same as/)).toBeNull();

  await fireEvent.press(screen.getByRole("button", { name: "Nord" }));
  const { tokens } = BUILTIN_THEMES.nord;
  expect(theme()).toBe(`nord ${tokens.accent} true`);
  expect(selected("Nord")).toBe(true);
  expect(await AsyncStorage.getItem("termix-theme")).toBe("nord");
  expect(SystemUI.setBackgroundColorAsync).toHaveBeenLastCalledWith(
    tokens.content,
  );
  expect(republishWithPreferences).toHaveBeenCalled();
});

test("an accent comes from a swatch, a hex code or the theme", async () => {
  await show();
  await fireEvent.press(screen.getByRole("button", { name: "#e5484d" }));
  expect(theme()).toContain("#e5484d");
  expect(screen.getByTestId("color").props.children).toBe(
    "rgba(229,72,77,0.5) transparent",
  );

  const input = screen.getByLabelText("Accent color");
  await fireEvent.changeText(input, "#12345");
  expect(theme()).toContain("#e5484d");
  await fireEvent.changeText(input, "#123456");
  expect(theme()).toContain("#123456");

  await fireEvent.press(
    screen.getByRole("button", { name: "The theme's own" }),
  );
  expect(theme()).not.toContain("#123456");
  expect(getLookState().accent).toBe(THEME_ACCENT);
});

test("a linked server's look can be followed again", async () => {
  fakeServer((req) =>
    req.url.endsWith("/look")
      ? { status: 404 }
      : { data: { themeId: "gruvbox", accentColor: "#a855f7" } },
  );
  const account = await accounts.add("https://termix.example");
  await accounts.client(account.id)!.setToken("token");
  await accounts.setActive(account.id);
  await show();
  await act(() => refreshServerLook());
  expect(theme()).toBe("gruvbox #a855f7 true");

  const same = () =>
    screen.getAllByRole("button", { name: "Same as termix.example" });
  expect(same()).toHaveLength(2);
  expect(same()[0].props.accessibilityState?.selected).toBe(true);

  await fireEvent.press(screen.getByRole("button", { name: "Light" }));
  expect(theme()).toBe("light #a855f7 false");
  await fireEvent.press(same()[0]);
  expect(theme()).toBe("gruvbox #a855f7 true");
});
