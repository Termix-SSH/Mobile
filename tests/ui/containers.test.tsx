import {
  act,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react-native";
import { Linking, Modal, StyleSheet, View } from "react-native";
import {
  ActionRow,
  AdvancedBlock,
  Badge,
  Button,
  Card,
  CardGrid,
  ChoiceRow,
  ConfirmProvider,
  DocsLink,
  EmptyState,
  FormActions,
  FormPage,
  FormRow,
  InlineView,
  List,
  ListGroup,
  ListRow,
  LoadingState,
  MenuButton,
  Meter,
  meterTone,
  Pane,
  Popover,
  ProgressBar,
  PromptSheet,
  SectionCard,
  SettingRow,
  SettingsLinkRow,
  Sheet,
  StatusDot,
  Switch,
  Table,
  Tabs,
  Text,
  useConfirm,
} from "@/ui";
import { Screen } from "@/components/Screen";
import { boxShadow } from "@/constants/tokens";
import { TrashIcon } from "@/ui/icons";

let mockWidth = 390;
jest.mock("@/ui/motion", () => ({ useReduceMotion: () => false }));
jest.mock("@/contexts/ThemeContext", () => ({
  useTheme: () => ({ isDark: true }),
  useThemeColor: () => (token: string) => `token:${token}`,
}));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 20, bottom: 34, left: 0, right: 0 }),
}));
jest.mock("@/utils/window-class", () => ({
  ...jest.requireActual("@/utils/window-class"),
  useWindowInfo: () =>
    jest.requireActual("@/utils/window-class").windowInfo(mockWidth, 844),
}));

beforeEach(() => {
  mockWidth = 390;
});

const classOf = (id: string) => screen.getByTestId(id).props.className;

describe("cards and forms", () => {
  it("a card has one header with its actions, and a loading body", async () => {
    await render(
      <Card
        title="Backups"
        actions={<Button size="sm">Run</Button>}
        footer={<Text>3 of 8 GB</Text>}
        loading
      >
        <Text>body</Text>
      </Card>,
    );
    expect(screen.getAllByText("Backups")).toHaveLength(1);
    expect(screen.getByText("Run")).toBeTruthy();
    expect(screen.getByText("3 of 8 GB")).toBeTruthy();
    expect(screen.getByText("Loading")).toBeTruthy();
    expect(screen.queryByText("body")).toBeNull();
  });

  it("a grid shows as many columns as fit", async () => {
    await render(
      <View testID="wrap">
        <CardGrid minWidth={200}>
          <Text>a</Text>
          {null}
          <Text>b</Text>
        </CardGrid>
      </View>,
    );
    const width = () =>
      StyleSheet.flatten(screen.getByText("a").parent!.props.style).width;
    expect(width()).toBe("100%");
    await fireEvent(screen.getByTestId("wrap").children[0] as any, "layout", {
      nativeEvent: { layout: { width: 612 } },
    });
    expect(width()).toBe(300);
  });

  it("rows in a section card reach its sides", async () => {
    const row = (
      <SettingRow label="Theme">
        <Text>Dark</Text>
      </SettingRow>
    );
    await render(<SectionCard title="Look">{row}</SectionCard>);
    expect(JSON.stringify(screen.toJSON())).toContain("-mx-3 px-3");
    await render(
      <SectionCard title="Look" bodyClassName="">
        {row}
      </SectionCard>,
    );
    expect(JSON.stringify(screen.toJSON())).not.toContain("-mx-3");
  });

  it("a form row puts its label beside the field on wide tablets", async () => {
    const row = (
      <FormRow label="Port" hint="Usually 22">
        <View testID="field" />
      </FormRow>
    );
    await render(row);
    expect(JSON.stringify(screen.toJSON())).not.toContain("w-form-label");
    expect(screen.getByText("Usually 22")).toBeTruthy();
    mockWidth = 1280;
    await render(
      <>
        {row}
        <FormActions>
          <Button>Save</Button>
        </FormActions>
      </>,
    );
    // The buttons line up with the fields.
    expect(JSON.stringify(screen.toJSON()).match(/w-form-label/g)).toHaveLength(
      2,
    );
  });

  it("an error takes the place of the hint", async () => {
    await render(
      <FormRow label="Port" hint="Usually 22" error="Too high">
        <View />
      </FormRow>,
    );
    expect(screen.queryByText("Usually 22")).toBeNull();
    expect(screen.getByText("Too high")).toBeTruthy();
  });

  it("the advanced block opens under its own heading", async () => {
    await render(
      <AdvancedBlock>
        <Text>Keepalive</Text>
      </AdvancedBlock>,
    );
    expect(screen.queryByText("Keepalive")).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Advanced" }));
    expect(screen.getByText("Keepalive")).toBeTruthy();
  });

  it("a form page has its buttons, status and end on top", async () => {
    await render(
      <FormPage
        title="Edit host"
        actions={<Button>Save</Button>}
        status="2 problems"
        end={<Button variant="normal">Cancel</Button>}
      >
        <Text>fields</Text>
      </FormPage>,
    );
    for (const text of ["Edit host", "Save", "2 problems", "Cancel", "fields"])
      expect(screen.getByText(text)).toBeTruthy();
  });
});

describe("rows", () => {
  it("a list hides the last row's line behind its edge", async () => {
    await render(
      <List>
        <ListRow testID="row" title="web" />
      </List>,
    );
    expect(classOf("row")).toContain("border-b border-line");
    const inner = screen.getByTestId("row").parent!;
    expect(StyleSheet.flatten(inner.props.style).marginBottom).toBe(-1);
  });

  it("the row button and a long press open the same menu", async () => {
    const remove = jest.fn();
    await render(
      <ListRow
        testID="row"
        title="web"
        menu={[{ id: "rm", label: "Remove", onPress: remove }]}
      />,
    );
    const at = { nativeEvent: { pageX: 10, pageY: 10 } };
    await fireEvent.press(screen.getByLabelText("More actions"), at);
    await fireEvent.press(screen.getByText("Remove"));
    expect(remove).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Remove")).toBeNull();
    await fireEvent(screen.getByTestId("row"), "longPress", at);
    expect(screen.getByText("Remove")).toBeTruthy();
  });

  it("a selected row uses the selected color for all its text", async () => {
    await render(<ListRow testID="row" title="web" meta="up" selected />);
    expect(classOf("row")).toContain("bg-selected");
    for (const text of ["web", "up"])
      expect(screen.getByText(text).props.className).toContain(
        "text-selected-fg",
      );
  });

  it("a table shows a head and its rows", async () => {
    const press = jest.fn();
    await render(
      <Table
        label="Disks"
        rows={[{ id: "sda", size: 500 }]}
        rowKey={(r) => r.id}
        onRowPress={press}
        columns={[
          { id: "name", label: "Name", render: (r) => r.id },
          { id: "size", label: "Size", align: "right", render: (r) => r.size },
        ]}
      />,
    );
    expect(screen.getByText("Size")).toBeTruthy();
    await fireEvent.press(screen.getByText("500"));
    expect(press).toHaveBeenCalledWith({ id: "sda", size: 500 });
  });

  it("a choice row shows its value and picks another", async () => {
    const onChange = jest.fn();
    await render(
      <ChoiceRow
        label="Density"
        value="a"
        options={[
          { value: "a", label: "Comfortable" },
          { value: "b", label: "Compact" },
        ]}
        onChange={onChange}
      />,
    );
    await fireEvent.press(screen.getByLabelText("Density: Comfortable"));
    await fireEvent.press(screen.getByText("Compact"));
    expect(onChange).toHaveBeenCalledWith("b");
  });

  it("a link row, a group head, a badge and a dot say what they are", async () => {
    const onPress = jest.fn();
    await render(
      <>
        <SettingsLinkRow label="Sync" value="On" onPress={onPress} />
        <ListGroup count={3}>Production</ListGroup>
        <Badge variant="error">Failed</Badge>
        <StatusDot tone="ok" label="Online" />
      </>,
    );
    await fireEvent.press(screen.getByRole("button", { name: "Sync" }));
    expect(onPress).toHaveBeenCalled();
    expect(screen.getByText("3")).toBeTruthy();
    expect(screen.getByText("Failed").props.className).toContain("text-error");
    expect(screen.getByLabelText("Online")).toBeTruthy();
  });
});

describe("areas", () => {
  it("a pane draws only the lines it is given", async () => {
    await render(
      <>
        <Pane testID="one" edge={["top", "left"]} />
        <ActionRow end={<Text>end</Text>}>
          <Text>main</Text>
        </ActionRow>
      </>,
    );
    expect(classOf("one")).toContain("border-t border-l");
    expect(classOf("one")).not.toContain("border-b");
    expect(screen.getByText("main")).toBeTruthy();
    expect(screen.getByText("end")).toBeTruthy();
  });

  it("only the active tab has the mark", async () => {
    const onChange = jest.fn();
    await render(
      <Tabs
        options={[
          { id: "a", label: "Files" },
          { id: "b", label: "Docker" },
        ]}
        value="a"
        onChange={onChange}
      />,
    );
    const json = JSON.stringify(screen.toJSON());
    expect(json.match(/bg-accent/g)).toHaveLength(1);
    await fireEvent.press(screen.getByRole("tab", { name: "Docker" }));
    expect(onChange).toHaveBeenCalledWith("b");
  });

  it("a screen and a sub page share the header with Back", async () => {
    const back = jest.fn();
    await render(
      <Screen title="Snippets" subtitle="12 saved" onBack={back}>
        <Text>list</Text>
      </Screen>,
    );
    await fireEvent.press(screen.getByLabelText("Back"));
    expect(back).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("header", { name: "Snippets" })).toBeTruthy();
    await render(
      <InlineView open onClose={back} title="Stack">
        <Text>page</Text>
      </InlineView>,
    );
    await fireEvent.press(screen.getByLabelText("Back"));
    expect(back).toHaveBeenCalledTimes(2);
  });

  it("an inline view can take a form header instead", async () => {
    await render(
      <InlineView open onClose={() => {}} header={<Text>own header</Text>}>
        <Text>body</Text>
      </InlineView>,
    );
    expect(screen.getByText("own header")).toBeTruthy();
    expect(screen.queryByLabelText("Back")).toBeNull();
  });
});

describe("floats", () => {
  it("turns a shadow token into a style", () => {
    expect(boxShadow("0 4 16 0 #00000080")).toBe("0px 4px 16px 0px #00000080");
  });

  it("opening a menu closes the one before it", async () => {
    const items = (label: string) => [{ id: "x", label, onPress: () => {} }];
    await render(
      <>
        <MenuButton label="first" items={items("From first")} />
        <MenuButton label="second" items={items("From second")} />
      </>,
    );
    const at = { nativeEvent: { pageX: 10, pageY: 10 } };
    await fireEvent.press(screen.getByLabelText("first"), at);
    expect(screen.getByText("From first")).toBeTruthy();
    await fireEvent.press(
      screen.getByLabelText("second", { includeHiddenElements: true }),
      at,
    );
    expect(screen.queryByText("From first")).toBeNull();
    expect(screen.getByText("From second")).toBeTruthy();
  });

  it("a menu keeps an icon column when one item has an icon", async () => {
    await render(
      <MenuButton
        label="more"
        items={[
          { id: "a", label: "Copy", shortcut: "Ctrl+C", onPress: () => {} },
          { id: "b", label: "Delete", icon: TrashIcon, onPress: () => {} },
        ]}
      />,
    );
    await fireEvent.press(screen.getByLabelText("more"), {
      nativeEvent: { pageX: 10, pageY: 10 },
    });
    expect(screen.getByText("Ctrl+C")).toBeTruthy();
    expect(
      JSON.stringify(screen.toJSON()).match(/w-4 shrink-0 items-center/g),
    ).toHaveLength(2);
  });

  it("menu items are beside the backdrop, and a system one waits", async () => {
    const pick = jest.fn();
    // The mock drops a hidden modal, so keep what it was last given.
    let dismissed: (() => void) | undefined;
    const proto = Modal.prototype as unknown as {
      render: () => React.ReactNode;
      props: { onDismiss?: () => void };
    };
    const original = proto.render;
    const spy = jest.spyOn(proto, "render").mockImplementation(function (
      this: typeof proto,
    ) {
      dismissed = this.props.onDismiss;
      return original.call(this);
    });
    await render(
      <MenuButton
        label="add"
        items={[{ id: "u", label: "Upload", system: true, onPress: pick }]}
      />,
    );
    await fireEvent.press(screen.getByLabelText("add"), {
      nativeEvent: { pageX: 10, pageY: 10 },
    });
    // iOS reads an element and all it holds as one.
    const backdrop = screen.getByLabelText("Close menu");
    expect(within(backdrop).queryByText("Upload")).toBeNull();
    await fireEvent.press(screen.getByText("Upload"));
    expect(pick).not.toHaveBeenCalled();
    await act(async () => dismissed?.());
    expect(pick).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });

  it("a sheet and a popover close", async () => {
    const close = jest.fn();
    await render(
      <Sheet visible onClose={close} title="Pick" toolbar={<Text>find</Text>}>
        <Text>rows</Text>
      </Sheet>,
    );
    expect(screen.getByText("find")).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("Close"));
    expect(close).toHaveBeenCalledTimes(1);
    await render(
      <Popover anchor={{ x: 5, y: 90, width: 20 }} onClose={close}>
        <Text>keys</Text>
      </Popover>,
    );
    expect(screen.getByText("keys")).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("Close"));
    expect(close).toHaveBeenCalledTimes(2);
  });

  it("a confirm answers yes or no", async () => {
    let answer: boolean | null = null;
    function Ask() {
      const confirm = useConfirm();
      return (
        <Button
          onPress={() => {
            void confirm({ title: "Delete web?" }).then((ok) => {
              answer = ok;
            });
          }}
        >
          Ask
        </Button>
      );
    }
    await render(
      <ConfirmProvider>
        <Ask />
      </ConfirmProvider>,
    );
    await fireEvent.press(screen.getByText("Ask"));
    await fireEvent.press(screen.getByText("Delete"));
    expect(answer).toBe(true);
    await fireEvent.press(screen.getByText("Ask"));
    await fireEvent.press(screen.getByText("Cancel"));
    expect(answer).toBe(false);
  });

  it("a prompt sheet sends what was typed", async () => {
    const submit = jest.fn();
    await render(
      <PromptSheet
        visible
        title="Folder name"
        onSubmit={submit}
        onCancel={() => {}}
      />,
    );
    await fireEvent.press(screen.getByText("Save"));
    expect(submit).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByLabelText("Folder name"), "prod");
    await fireEvent.press(screen.getByText("Save"));
    expect(submit).toHaveBeenCalledWith("prod");
  });
});

describe("states", () => {
  it("an empty state offers its action", async () => {
    await render(
      <EmptyState title="No hosts yet" action={<Button>Add host</Button>} />,
    );
    expect(screen.getByRole("header", { name: "No hosts yet" })).toBeTruthy();
    expect(screen.getByText("Add host")).toBeTruthy();
  });

  it("a loading state says so at once and spins late", async () => {
    jest.useFakeTimers();
    await render(<LoadingState label="Loading hosts" />);
    expect(screen.getByText("Loading hosts")).toBeTruthy();
    const spins = () =>
      JSON.stringify(screen.toJSON()).includes("ActivityIndicator");
    expect(spins()).toBe(false);
    await act(async () => jest.advanceTimersByTime(301));
    expect(spins()).toBe(true);
    jest.useRealTimers();
  });

  it("a meter warns from 75 and fails from 90", async () => {
    expect([null, 74, 75, 89, 90].map(meterTone)).toEqual([
      "none",
      "ok",
      "warn",
      "warn",
      "error",
    ]);
    await render(<Meter percent={140} label="Disk" />);
    expect(screen.getByText("100%")).toBeTruthy();
    expect(classOf("meter-fill")).toContain("bg-error");
  });

  it("a progress bar shows how far, or that it is moving", async () => {
    await render(<ProgressBar percent={40} label="Copying" />);
    expect(
      screen.getByRole("progressbar", { name: "Copying" }).props
        .accessibilityValue.now,
    ).toBe(40);
    await render(<ProgressBar percent={null} label="Copying" />);
    expect(screen.getByTestId("progress-unknown")).toBeTruthy();
  });

  it("a docs link opens the page", async () => {
    const open = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
    await render(<DocsLink page="features/terminal" />);
    await fireEvent.press(screen.getByLabelText("Docs"));
    expect(open).toHaveBeenCalledWith(
      "https://docs.termix.site/features/terminal",
    );
  });

  it("a switch in a setting row keeps its own name", async () => {
    await render(
      <SettingRow label="Lock" badge="New" description="Asks for the PIN">
        <Switch checked={false} onChange={() => {}} accessibilityLabel="Lock" />
      </SettingRow>,
    );
    expect(screen.getByRole("switch", { name: "Lock" })).toBeTruthy();
    expect(screen.getByText("New")).toBeTruthy();
  });
});
