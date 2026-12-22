import { fireEvent, render, screen } from "@testing-library/react-native";
import { TabStrip } from "@/screens/sessions/navigation/TabStrip";
import type { TerminalSession } from "@/contexts/TerminalSessionsContext";

const mockScrollTo = jest.fn();
jest.mock("react-native-gesture-handler", () => {
  const React = jest.requireActual("react");
  const { View } = jest.requireActual("react-native");
  return {
    ...jest.requireActual("react-native-gesture-handler"),
    GestureDetector: ({ children }: { children: React.ReactNode }) => children,
    ScrollView: ({ ref, ...props }: { ref: React.Ref<unknown> }) => {
      React.useImperativeHandle(ref, () => ({ scrollTo: mockScrollTo }));
      return <View testID="strip" {...props} />;
    },
  };
});
jest.mock("@/core/features", () => ({
  features: { sessionTab: () => undefined },
}));
jest.mock("@/core/sessions/status", () => ({ useSessionStatuses: () => ({}) }));
jest.mock("@/contexts/session-tabs", () => ({
  displayTitle: (s: { title: string }) => s.title,
}));
jest.mock("@/contexts/ThemeContext", () => ({
  useTheme: () => ({ isDark: true }),
  useThemeColor: () => () => "#000000",
}));

const tabs = ["a", "b"].map((id) => ({
  id,
  title: `tab ${id}`,
  type: "terminal",
})) as unknown as TerminalSession[];

async function openStrip() {
  const strip = await render(
    <TabStrip
      sessions={tabs}
      activeSessionId="b"
      compact={false}
      onTabPress={jest.fn()}
      onTabClose={jest.fn()}
    />,
  );
  await fireEvent(screen.getByLabelText("tab b"), "layout", {
    nativeEvent: { layout: { x: 300, y: 0, width: 200, height: 40 } },
  });
  mockScrollTo.mockClear();
  return strip;
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test("the open tab is scrolled to again once the strip knows its size", async () => {
  await openStrip();
  await fireEvent(screen.getByTestId("strip"), "contentSizeChange", 500, 40);
  expect(mockScrollTo).toHaveBeenCalledTimes(1);
  expect(mockScrollTo.mock.calls[0][0].x).toBeGreaterThan(200);
});

test("it goes once more after the last layout change, for tabs that mount late", async () => {
  await openStrip();
  await fireEvent(screen.getByTestId("strip"), "contentSizeChange", 400, 40);
  await fireEvent(screen.getByTestId("strip"), "contentSizeChange", 500, 40);
  mockScrollTo.mockClear();
  jest.advanceTimersByTime(1000);
  expect(mockScrollTo).toHaveBeenCalledTimes(1);
  expect(mockScrollTo.mock.calls[0][0].x).toBeGreaterThan(200);
});

test("a closed strip doesn't scroll anymore", async () => {
  const strip = await openStrip();
  await strip.unmount();
  mockScrollTo.mockClear();
  jest.advanceTimersByTime(1000);
  expect(mockScrollTo).not.toHaveBeenCalled();
});
