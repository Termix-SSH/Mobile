import { fireEvent, render, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import { LongRows } from "@/ui/LongRows";

jest.mock("@/contexts/ThemeContext", () => ({
  useThemeColor: () => () => "#888",
}));

test("a long list draws 100 rows and more on a tap", async () => {
  const items = Array.from({ length: 5000 }, (_, id) => ({ id }));
  await render(
    <LongRows items={items}>
      {(item) => <Text>{`host ${item.id}`}</Text>}
    </LongRows>,
  );
  expect(screen.getAllByText(/^host /)).toHaveLength(100);
  await fireEvent.press(screen.getByText("Show 4900 more"));
  expect(screen.getAllByText(/^host /)).toHaveLength(200);
});

test("a short list has no extra row", async () => {
  await render(
    <LongRows items={[{ id: 1 }]}>{() => <Text>one</Text>}</LongRows>,
  );
  expect(screen.queryByText(/^Show/)).toBeNull();
});
