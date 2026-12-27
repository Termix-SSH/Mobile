import { render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { ScanSheet } from "@/features/host-transfer/ScanSheet";
import { phoneWindow, tabletWindow } from "../../helpers/window";

jest.mock("expo-camera", () => ({
  CameraView: () => null,
  useCameraPermissions: () => [{ granted: true }, jest.fn()],
}));
jest.mock("@/contexts/ThemeContext", () => ({
  useTheme: () => ({ isDark: true }),
  useThemeColor: () => () => "#000000",
}));
jest.mock("react-native-safe-area-context", () => ({
  ...jest.requireActual("react-native-safe-area-context"),
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

test.each([
  ["phone", phoneWindow, 390, 844],
  ["tablet", tabletWindow, 1280, 800],
])(
  "the camera is a square that fits a %s",
  async (_, setSize, width, height) => {
    await setSize();
    await render(
      <ScanSheet visible onClose={jest.fn()} onScanned={jest.fn()} />,
    );
    const box = StyleSheet.flatten(
      screen.getByTestId("scan-camera").props.style,
    );
    expect(box.width).toBe(box.height);
    expect(box.width).toBeLessThan(width);
    expect(box.height).toBeLessThanOrEqual(height / 2);
  },
);
