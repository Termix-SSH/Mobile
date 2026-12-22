import { fireEvent, render, screen } from "@testing-library/react-native";
import { BackHandler, Text, View } from "react-native";
import { CardGrid } from "@/ui/Card";
import { FindHeading, FindPanel } from "@/ui/FindPanel";
import { ShortForm } from "@/ui/ShortForm";
import { Tile } from "@/ui/Tile";

jest.mock("@/contexts/ThemeContext", () => ({
  useThemeColor: () => () => "#888",
}));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 10, bottom: 0, left: 0, right: 0 }),
}));
jest.mock("@/utils/window-class", () => ({
  useWindowInfo: () => ({ fold: null, width: 800, height: 600 }),
}));

test("card columns take cards in turn and skip the ones that aren't there", async () => {
  await render(
    <CardGrid columns={2} first={300} columnGap={20} testID="grid">
      <Text>one</Text>
      {null}
      <Text>two</Text>
      <Text>three</Text>
    </CardGrid>,
  );
  expect(screen.getByTestId("grid")).toHaveStyle({ gap: 20 });
  expect(screen.getByTestId("grid-0")).toHaveStyle({ width: 300 });
  expect(screen.getByTestId("grid-1")).toHaveStyle({ flex: 1 });
  expect(screen.getByTestId("grid-0")).toContainElement(
    screen.getByText("three"),
  );
  expect(screen.getByTestId("grid-1")).toContainElement(
    screen.getByText("two"),
  );
});

test("a tile is pressed by its name, shown or not", async () => {
  const press = jest.fn();
  await render(
    <View>
      <Tile label="Grafana" note="10.0.0.1" onPress={press} />
      <Tile label="Hidden" hideLabel onPress={press} />
    </View>,
  );
  expect(screen.getByText("10.0.0.1")).toBeTruthy();
  expect(screen.queryByText("Hidden")).toBeNull();
  await fireEvent.press(screen.getByLabelText("Hidden"));
  await fireEvent.press(screen.getByLabelText("Grafana"));
  expect(press).toHaveBeenCalledTimes(2);
});

test("a short form shows its header, title and body", async () => {
  await render(
    <ShortForm header={<Text>bar</Text>} title="Sign in" hint="To your server">
      <Text>field</Text>
    </ShortForm>,
  );
  for (const text of ["bar", "Sign in", "To your server", "field"]) {
    expect(screen.getByText(text)).toBeTruthy();
  }
});

test("the find panel closes on the backdrop and on Android back", async () => {
  const close = jest.fn();
  let back: (() => boolean) | undefined;
  const add = jest
    .spyOn(BackHandler, "addEventListener")
    .mockImplementation((_name, handler) => {
      back = handler as () => boolean;
      return { remove: jest.fn() };
    });
  await render(
    <FindPanel search={<Text>search</Text>} onClose={close}>
      <FindHeading>Hosts</FindHeading>
    </FindPanel>,
  );
  expect(screen.getByText("Hosts")).toBeTruthy();
  await fireEvent.press(screen.getByLabelText("Close"));
  expect(back?.()).toBe(true);
  expect(close).toHaveBeenCalledTimes(2);
  add.mockRestore();
});
