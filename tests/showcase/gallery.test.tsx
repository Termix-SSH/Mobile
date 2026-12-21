import { render, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import { ConfirmProvider } from "@/ui";
import { Gallery, GALLERY_PAGES } from "@/showcase/Gallery";
import { findScenario, GALLERY_COUNT } from "@/showcase/scenarios";

jest.mock("sonner-native", () => ({
  Toaster: () => null,
  toast: Object.assign(jest.fn(), { success: jest.fn(), dismiss: jest.fn() }),
}));
jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
jest.mock("@/screens/shell/navigate", () => ({ openTab: jest.fn() }));
jest.mock("@/contexts/ThemeContext", () => ({
  useTheme: () => ({ isDark: true }),
  useThemeColor: () => (token: string) => token,
}));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

test("every gallery page has a scenario", () => {
  expect(GALLERY_COUNT).toBe(GALLERY_PAGES);
  expect(findScenario(`gallery-${GALLERY_PAGES}`)).toBeTruthy();
});

test.each(Array.from({ length: GALLERY_PAGES }, (_, i) => i + 1))(
  "gallery page %i draws",
  async (page) => {
    await render(
      <ConfirmProvider>
        <Text>root</Text>
        <Gallery page={page} />
      </ConfirmProvider>,
    );
    expect(
      screen.getAllByRole("header", { includeHiddenElements: true }).length,
    ).toBeGreaterThan(0);
  },
);
