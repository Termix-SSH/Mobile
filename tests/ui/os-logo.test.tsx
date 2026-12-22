import { fireEvent, render, screen } from "@testing-library/react-native";
import { OsLogo, Swatch } from "@/ui";
import { OS_LOGO_PATHS } from "@/ui/os-logo-paths";
import { osLogoId } from "@/core/hosts/host-os";

jest.mock("@/contexts/ThemeContext", () => ({
  useThemeColor: () => () => "#888888",
  useUiColors: () => ({ brand: "#888888" }),
  useTheme: () => ({ resolvedTheme: "dark" }),
}));

test("every OS we can name has a logo", () => {
  for (const os of [
    "Ubuntu",
    "Debian",
    "Fedora",
    "Alpine",
    "Windows",
    "macOS",
    "FreeBSD",
    "TrueNAS",
  ]) {
    expect(OS_LOGO_PATHS[osLogoId(os)!]).toBeDefined();
  }
});

test("a logo is named for screen readers", async () => {
  await render(<OsLogo id="debian" color="#888888" label="Debian" />);
  expect(screen.getByLabelText("Debian")).toBeTruthy();
});

test("a swatch picks its color", async () => {
  const onPress = jest.fn();
  await render(
    <Swatch color="#22c55e" label="Green" selected onPress={onPress} />,
  );
  await fireEvent.press(screen.getByLabelText("Green"));
  expect(onPress).toHaveBeenCalled();
});
