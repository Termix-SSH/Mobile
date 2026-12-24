import { render } from "@testing-library/react-native";
import { transferActivity } from "@/core/transfers";
import { Toaster } from "@/ui";
import { useRaiseToasts } from "@/ui/toast-floor";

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
  expect(mockProps.offset).toBe(34 + 52 + 8);
  expect(mockProps.toastOptions.style.boxShadow).toBe("token:shadow-menu");
});

test("it stays above the key row and tab bar of a session", async () => {
  function Session({ bars }: { bars: number }) {
    useRaiseToasts(bars);
    return <Toaster />;
  }
  const view = await render(<Session bars={150} />);
  expect(mockProps.offset).toBe(150 + 8);
  await view.rerender(<Session bars={0} />);
  expect(mockProps.offset).toBe(34 + 52 + 8);
  await view.rerender(<Session bars={150} />);
  await view.unmount();
  await render(<Toaster />);
  expect(mockProps.offset).toBe(34 + 52 + 8);
});

test("it leaves room for the transfer line of a phone", async () => {
  const stop = transferActivity.register({
    sessionId: "s1",
    hostName: "web",
    subscribe: () => () => {},
    read: () => ({ active: 1, failed: 0, done: 1, total: 2 }),
    cancel: () => {},
    clear: () => {},
  });
  await render(<Toaster />);
  expect(mockProps.offset).toBe(34 + 52 + 44 + 8 + 8);
  stop();
});

test("it stays above the keyboard, and lower on a tablet", async () => {
  mockKeyboard = 300;
  await render(<Toaster />);
  expect(mockProps.offset).toBe(308);
  mockKeyboard = 0;
  mockWidth = 1000;
  await render(<Toaster />);
  // The status bar of a tablet is 24 high.
  expect(mockProps.offset).toBe(34 + 24 + 8);
  // In the middle of the space beside the sidebar.
  expect(mockProps.toastOptions.toastContainerStyle).toEqual({
    width: 480,
    marginLeft: 250 + (1000 - 250 - 480) / 2,
  });
});
