import { render } from "@testing-library/react-native";
import { Toaster } from "@/ui";

let mockProps: any;
let mockWidth = 390;
let mockKeyboard = 0;
jest.mock("sonner-native", () => ({
  Toaster: (props: any) => {
    mockProps = props;
    return null;
  },
}));
jest.mock("@/contexts/ThemeContext", () => ({
  useTheme: () => ({ isDark: true }),
  useThemeColor: () => (token: string) => `token:${token}`,
}));
jest.mock("@/contexts/KeyboardContext", () => ({
  ...jest.requireActual("@/contexts/KeyboardContext"),
  useKeyboard: () => ({
    keyboardHeight: mockKeyboard,
    isKeyboardVisible: mockKeyboard > 0,
  }),
}));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 20, bottom: 34, left: 0, right: 0 }),
}));
jest.mock("@/utils/window-class", () => ({
  ...jest.requireActual("@/utils/window-class"),
  useWindowInfo: () =>
    jest.requireActual("@/utils/window-class").windowInfo(mockWidth, 844),
}));

test("one toast at a time, a step above the bottom bar", async () => {
  await render(<Toaster />);
  expect(mockProps.visibleToasts).toBe(1);
  expect(mockProps.position).toBe("bottom-center");
  expect(mockProps.offset).toBe(34 + 56 + 8);
  expect(mockProps.toastOptions.style.boxShadow).toBe("token:shadow-menu");
});

test("it stays above the keyboard, and lower without a bottom bar", async () => {
  mockKeyboard = 300;
  await render(<Toaster />);
  expect(mockProps.offset).toBe(308);
  mockKeyboard = 0;
  mockWidth = 1000;
  await render(<Toaster />);
  expect(mockProps.offset).toBe(42);
  // In the middle of the space beside the rail.
  expect(mockProps.toastOptions.toastContainerStyle).toEqual({
    width: 480,
    marginLeft: 84 + (1000 - 84 - 480) / 2,
  });
});
