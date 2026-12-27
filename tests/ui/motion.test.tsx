import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { Spinner } from "@/ui/Spinner";
import { Text } from "@/ui/Text";
import { Touchable } from "@/ui/Touchable";

let mockStill = false;
jest.mock("@/ui/motion", () => ({ useReduceMotion: () => mockStill }));
jest.mock("@/contexts/ThemeContext", () => ({
  useTheme: () => ({}),
  useThemeColor: () => () => "#123456",
}));

const fs = require("fs");
const path = require("path");

afterEach(() => {
  mockStill = false;
});

test("the spinner is plain words with Reduce motion on", async () => {
  const view = await render(<Spinner testID="spin" />);
  expect(screen.getByTestId("spin")).toBeTruthy();
  mockStill = true;
  await view.rerender(<Spinner testID="spin" />);
  expect(screen.queryByTestId("spin")).toBeNull();
  expect(screen.getByText("Loading")).toBeTruthy();
});

test("a captioned spinner adds no second line of words", async () => {
  mockStill = true;
  await render(<Spinner captioned />);
  expect(screen.queryByText("Loading")).toBeNull();
});

test("a held control dims at once and comes back", async () => {
  const onPress = jest.fn();
  await render(
    <Touchable testID="t" activeOpacity={0.5} onPress={onPress}>
      <Text>Go</Text>
    </Touchable>,
  );
  const opacity = () =>
    StyleSheet.flatten(screen.getByTestId("t").props.style)?.opacity;
  await fireEvent(screen.getByTestId("t"), "pressIn");
  expect(opacity()).toBe(0.5);
  await fireEvent(screen.getByTestId("t"), "pressOut");
  expect(opacity()).toBeUndefined();
  await fireEvent.press(screen.getByText("Go"));
  expect(onPress).toHaveBeenCalled();
});

// The list of what may move is in src/ui/motion.ts.
test("nothing in the app animates on its own", () => {
  const root = path.join(__dirname, "../..");
  const banned =
    /LayoutAnimation|Animated\.(timing|spring|loop|decay)|\b(entering|exiting)=\{|with(Timing|Spring|Repeat)\(|animated: true|TouchableOpacity\b(?!\.)|animationType="fade"/;
  // Meter.tsx holds the progress bar, which is on the list.
  const allowed = /src\/ui\/(Touchable|Meter)\.tsx$/;
  const found: string[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(file);
      else if (/\.tsx?$/.test(file) && !allowed.test(file)) {
        if (banned.test(fs.readFileSync(file, "utf8")))
          found.push(path.relative(root, file));
      }
    }
  };
  walk(path.join(root, "src"));
  walk(path.join(root, "app"));
  expect(found).toEqual([]);
});
