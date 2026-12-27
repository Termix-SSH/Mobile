import { act, render, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import { DragList } from "@/ui/DragList";

interface Row {
  key: string;
  item: string;
}
let list: {
  data: Row[];
  containerStyle: object[];
  onDragEnd: (result: { from: number; to: number; data: Row[] }) => void;
};

jest.mock("react-native-draggable-flatlist", () => ({
  __esModule: true,
  default: (props: any) => {
    list = props;
    return props.data.map((row: any) => (
      <props.renderItem key={row.key} item={row} />
    ));
  },
}));

it("gives every row a new key after a drop, even one that moved nothing", async () => {
  const onDragEnd = jest.fn();
  await render(
    <DragList
      data={["a", "b"]}
      keyExtractor={(s) => s}
      renderItem={({ item }) => <Text>{item}</Text>}
      onDragEnd={onDragEnd}
    />,
  );
  const before = list.data.map((row) => row.key);

  await act(async () => list.onDragEnd({ from: 0, to: 0, data: list.data }));

  expect(onDragEnd).toHaveBeenCalledWith({ from: 0, to: 0, data: ["a", "b"] });
  expect(list.data.map((row) => row.key)).not.toContain(before[0]);
  expect(list.data.map((row) => row.key)).not.toContain(before[1]);
  expect(screen.getByText("a")).toBeTruthy();
});

it("fills the space it is in, so it can scroll to its end", async () => {
  await render(
    <DragList data={["a"]} keyExtractor={(s) => s} renderItem={() => null} />,
  );
  expect(list.containerStyle[0]).toEqual({ flex: 1 });
});
