import { fireEvent, render, screen } from "@testing-library/react-native";
import {
  DragHandle,
  IconButton,
  KeyCap,
  ListGroup,
  ListRow,
  Notice,
  TableHead,
  ToolTab,
} from "@/ui";
import { SearchIcon, XIcon } from "@/ui/icons";

jest.mock("@/contexts/ThemeContext", () => ({
  useThemeColor: () => () => "#000000",
}));

test("a tool tab is one tab with its own close button", async () => {
  const onPress = jest.fn();
  const onClose = jest.fn();
  await render(
    <ToolTab
      label="web-01"
      spoken="web-01, reconnecting"
      active
      onPress={onPress}
      onClose={onClose}
      closeLabel="Close web-01"
    />,
  );
  const tab = screen.getByLabelText("web-01, reconnecting");
  expect(tab.props.accessibilityState).toEqual({ selected: true });
  await fireEvent.press(screen.getByLabelText("Close web-01"), {
    stopPropagation: jest.fn(),
  });
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(onPress).not.toHaveBeenCalled();
});

test("a key cap tells when it is held and when it is locked", async () => {
  const { rerender } = await render(<KeyCap label="Ctrl" active={false} />);
  const state = () => screen.getByLabelText("Ctrl").props.accessibilityState;
  expect(state()).toMatchObject({ selected: false });
  expect(screen.queryByTestId("key-locked")).toBeNull();
  await rerender(<KeyCap label="Ctrl" active locked />);
  expect(state()).toMatchObject({ selected: true });
  expect(screen.getByTestId("key-locked")).toBeTruthy();
});

test("an icon button that is on reads as selected", async () => {
  await render(<IconButton icon={SearchIcon} label="Find" active />);
  expect(screen.getByLabelText("Find").props.accessibilityState).toMatchObject({
    selected: true,
  });
});

test("the drag handle is one line wide and a locked one has no grip", async () => {
  const { rerender } = await render(<DragHandle testID="handle" />);
  expect(screen.getByTestId("handle")).toHaveStyle({ width: 1 });
  expect(screen.getByTestId("drag-grip")).toBeTruthy();
  await rerender(<DragHandle testID="handle" crease locked width={30} />);
  expect(screen.getByTestId("handle")).toHaveStyle({ width: 30 });
  expect(screen.queryByTestId("drag-grip")).toBeNull();
  expect(screen.getByTestId("drag-line")).toBeTruthy();
});

test("a table head sorts by the columns that can", async () => {
  const onSort = jest.fn();
  await render(
    <TableHead
      columns={[
        { id: "name", label: "Name" },
        { id: "mode", label: "Mode", sorts: false },
      ]}
      sort={{ by: "name", order: "asc" }}
      onSort={onSort}
    />,
  );
  await fireEvent.press(screen.getByLabelText("Name"));
  await fireEvent.press(screen.getByLabelText("Mode"));
  expect(onSort.mock.calls).toEqual([["name"]]);
});

test("a row in a long list asks its list for the menu", async () => {
  const onMenu = jest.fn();
  const nativeEvent = { pageX: 5, pageY: 9 };
  await render(<ListRow title="a.log" onMenu={onMenu} menuLabel="More" />);
  await fireEvent.press(screen.getByLabelText("More"), { nativeEvent });
  await fireEvent(screen.getByText("a.log"), "longPress", { nativeEvent });
  expect(onMenu.mock.calls).toEqual([[{ x: 5, y: 9 }], [{ x: 5, y: 9 }]]);
});

test("a notice shows its text and its buttons", async () => {
  await render(
    <Notice tone="error" actions={<IconButton icon={SearchIcon} label="Go" />}>
      Could not connect
    </Notice>,
  );
  expect(screen.getByText("Could not connect")).toBeTruthy();
  expect(screen.getByLabelText("Go")).toBeTruthy();
});

test("a list group opens and closes, and says which it is", async () => {
  const onToggle = jest.fn();
  await render(
    <ListGroup count={2} open={false} onToggle={onToggle}>
      Database
    </ListGroup>,
  );
  const head = screen.getByRole("button", { name: /Database/ });
  expect(head.props.accessibilityState).toMatchObject({ expanded: false });
  await fireEvent.press(head);
  expect(onToggle).toHaveBeenCalled();
});

test("the button at the end of a row does not press the row", async () => {
  const onRow = jest.fn();
  const onEnd = jest.fn();
  await render(
    <ListRow
      title="web"
      onPress={onRow}
      end={<IconButton icon={XIcon} label="Close" onPress={onEnd} />}
    />,
  );
  await fireEvent.press(screen.getByLabelText("Close"));
  expect(onEnd).toHaveBeenCalled();
  expect(onRow).not.toHaveBeenCalled();
});
