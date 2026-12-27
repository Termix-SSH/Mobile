import {
  fireEvent,
  render,
  renderHook,
  screen,
} from "@testing-library/react-native";
import { Text } from "react-native";

import { Button } from "@/ui/Button";
import { CountBadge, NavRow, StatusItem, TabButton } from "@/ui/NavRow";
import {
  BottomBarShown,
  SafeAreaPadded,
  SideBarShown,
  useBottomInset,
  useSideInsets,
  useTopInset,
} from "@/ui/bottom-inset";

jest.mock("react-native-safe-area-context", () => ({
  // A right inset like the iPhone Duo status rail.
  useSafeAreaInsets: () => ({ top: 20, bottom: 34, left: 0, right: 86 }),
}));
jest.mock("@/contexts/ThemeContext", () => ({
  useThemeColor: () => (token: string) => `token:${token}`,
}));

test("views above the bottom bar leave the bottom inset to it", async () => {
  const alone = await renderHook(() => useBottomInset());
  expect(alone.result.current).toBe(34);
  const inTabs = await renderHook(() => useBottomInset(), {
    wrapper: ({ children }) => (
      <BottomBarShown.Provider value>{children}</BottomBarShown.Provider>
    ),
  });
  expect(inTabs.result.current).toBe(0);
});

test("a view on a padded stage skips the top and the sides", async () => {
  const alone = await renderHook(() => useSideInsets());
  expect(alone.result.current).toEqual({ left: 0, right: 86 });
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <SafeAreaPadded.Provider value>{children}</SafeAreaPadded.Provider>
  );
  const inStage = await renderHook(() => useSideInsets(), { wrapper });
  expect(inStage.result.current).toEqual({ left: 0, right: 0 });
  const top = await renderHook(() => useTopInset(), { wrapper });
  expect(top.result.current).toBe(0);
});

test("a rail pads its own side, so screens beside it skip only that inset", async () => {
  const right = await renderHook(() => useSideInsets(), {
    wrapper: ({ children }: { children: React.ReactNode }) => (
      <SideBarShown.Provider value="right">{children}</SideBarShown.Provider>
    ),
  });
  expect(right.result.current).toEqual({ left: 0, right: 0 });
  const left = await renderHook(() => useSideInsets(), {
    wrapper: ({ children }: { children: React.ReactNode }) => (
      <SideBarShown.Provider value="left">{children}</SideBarShown.Provider>
    ),
  });
  // A left rail leaves the Duo bar column on the right to the screen.
  expect(left.result.current).toEqual({ left: 0, right: 86 });
});

function Icon({ color }: { color?: string }) {
  return <Text testID="icon">{color ?? "none"}</Text>;
}

test("an icon with no color follows the button text color", async () => {
  await render(
    <Button variant="normal" icon={<Icon />}>
      Link a server
    </Button>,
  );
  expect(screen.getByTestId("icon").props.children).toBe("token:fg");
});

test("an icon keeps a color of its own", async () => {
  await render(<Button icon={<Icon color="red" />}>Add</Button>);
  expect(screen.getByTestId("icon").props.children).toBe("red");
});

test("a tab says it is the current one and shows its count", async () => {
  const onPress = jest.fn();
  await render(
    <TabButton
      label="Sessions"
      spoken="Sessions, 3 open"
      icon={null}
      selected
      count={3}
      edge="top"
      minHeight={52}
      onPress={onPress}
    />,
  );
  const tab = screen.getByLabelText("Sessions, 3 open");
  expect(tab.props.accessibilityState).toMatchObject({ selected: true });
  expect(screen.getByText("3")).toBeTruthy();
  await fireEvent.press(tab);
  expect(onPress).toHaveBeenCalledTimes(1);
});

test("a count badge hides at zero and stops at 99", async () => {
  await render(<CountBadge count={0} />);
  expect(screen.toJSON()).toBeNull();
  await render(<CountBadge count={140} />);
  expect(screen.getByText("99+")).toBeTruthy();
});

test("a sidebar row opens on a tap and has a menu on a long press", async () => {
  const onPress = jest.fn();
  const onMenu = jest.fn();
  await render(
    <NavRow label="web" note="(2)" onPress={onPress} onMenu={onMenu} />,
  );
  expect(screen.getByText("(2)")).toBeTruthy();
  await fireEvent.press(screen.getByLabelText("web"));
  await fireEvent(screen.getByLabelText("web"), "longPress");
  expect(onPress).toHaveBeenCalledTimes(1);
  expect(onMenu).toHaveBeenCalledTimes(1);
});

test("a status bar text is a button", async () => {
  const onPress = jest.fn();
  await render(<StatusItem label="2 connected" onPress={onPress} />);
  await fireEvent.press(screen.getByRole("button", { name: "2 connected" }));
  expect(onPress).toHaveBeenCalledTimes(1);
});
