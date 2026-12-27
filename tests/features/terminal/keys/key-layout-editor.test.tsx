import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { KeyLayoutEditor } from "@/features/terminal/keys/KeyLayoutEditor";
import { ConfirmProvider } from "@/ui";

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock("@/contexts/ThemeContext", () => ({
  useThemeColor: () => () => "#888",
  useTheme: () => ({ isDark: true }),
}));
jest.mock("react-native-draggable-flatlist", () => {
  const { FlatList } = jest.requireActual("react-native");
  const List = ({ renderItem, ...props }: any) => (
    <FlatList
      {...props}
      renderItem={({ item, index }: any) =>
        renderItem({ item, drag() {}, isActive: false, getIndex: () => index })
      }
    />
  );
  return { __esModule: true, default: List };
});

const layout = {
  tmuxPrefix: "b",
  rows: [
    {
      id: "main",
      label: "Main",
      groups: [
        {
          id: "keys",
          label: "Keys",
          keys: [
            { id: "pipe", label: "|", action: { type: "text", text: "|" } },
          ],
        },
      ],
    },
  ],
} as any;

const show = (onChange = jest.fn()) =>
  render(
    <ConfirmProvider>
      <KeyLayoutEditor
        layout={layout}
        onChange={onChange}
        onReset={jest.fn()}
      />
    </ConfirmProvider>,
  );

test("goes from rows to groups to keys, and takes a key out", async () => {
  const onChange = jest.fn();
  await show(onChange);
  await fireEvent.press(screen.getByText("Main"));
  await fireEvent.press(screen.getByText("Keys"));
  expect(screen.getByText("Main | Keys")).toBeTruthy();
  await fireEvent.press(screen.getByLabelText("Remove |"));
  expect(onChange.mock.calls[0][0].rows[0].groups[0].keys).toEqual([]);
});

test("a row's menu renames it in place", async () => {
  const onChange = jest.fn();
  await show(onChange);
  await fireEvent.press(screen.getByLabelText("More actions"), {
    nativeEvent: { pageX: 1, pageY: 1 },
  });
  await act(async () => {
    fireEvent.press(screen.getByText("Rename"));
  });
  await fireEvent.changeText(screen.getByLabelText("Name"), "Mine");
  await fireEvent.press(screen.getByLabelText("Rename"));
  expect(onChange.mock.calls[0][0].rows[0].label).toBe("Mine");
});
