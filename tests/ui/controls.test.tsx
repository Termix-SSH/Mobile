import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import {
  AddButton,
  Button,
  Checkbox,
  FormRow,
  IconButton,
  Input,
  PasswordInput,
  SearchBox,
  Segmented,
  Select,
  Switch,
  Text,
} from "@/ui";
import { blend, contrastRatio } from "@/constants/contrast";
import { THEME_VARS } from "@/constants/theme";
import { FADED } from "@/ui/Button";
import { UI_FONT, MONO_FONT, MONO_FONT_BOLD } from "@/constants/fonts";
import { BellIcon } from "@/ui/icons";
import { hasTextColor } from "@/ui/text-scale";
import { BUSY_DELAY_MS } from "@/ui/Spinner";

let mockStill = false;
let mockDark = true;
jest.mock("@/ui/motion", () => ({ useReduceMotion: () => mockStill }));
jest.mock("@/contexts/ThemeContext", () => ({
  useTheme: () => ({ isDark: mockDark }),
  useThemeColor: () => (token: string) => `token:${token}`,
}));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

afterEach(() => {
  mockStill = false;
  jest.useRealTimers();
});

const styleOf = (text: string) =>
  StyleSheet.flatten(screen.getByText(text).props.style);

describe("Text", () => {
  it("is the system font with two weights", async () => {
    await render(<Text weight="bold">strong</Text>);
    expect(styleOf("strong")).toMatchObject({
      fontFamily: UI_FONT,
      fontWeight: "600",
    });
    await render(<Text weight="medium">plain</Text>);
    expect(styleOf("plain").fontWeight).toBe("400");
  });

  it("is JetBrains Mono only when asked, with a family per weight", async () => {
    await render(<Text className="font-mono">code</Text>);
    expect(styleOf("code").fontFamily).toBe(MONO_FONT);
    expect(styleOf("code").fontWeight).toBeUndefined();
    await render(
      <Text className="font-mono" weight="strong">
        bold code
      </Text>,
    );
    expect(styleOf("bold code").fontFamily).toBe(MONO_FONT_BOLD);
    await render(<Text style={{ fontFamily: MONO_FONT }}>own</Text>);
    expect(styleOf("own")).not.toHaveProperty("fontWeight");
  });

  it("adds its color only when the classes have none", async () => {
    await render(<Text className="text-small">hi</Text>);
    expect(screen.getByText("hi").props.className).toBe("text-fg text-small");
    expect(hasTextColor("text-small text-center")).toBe(false);
    expect(hasTextColor(undefined)).toBe(false);
    expect(hasTextColor("text-small text-fg-dim")).toBe(true);
    expect(hasTextColor("text-fg-dim")).toBe(true);
  });
});

describe("Button", () => {
  const button = () => screen.getByRole("button");

  it("maps the old variant names to the new looks", async () => {
    const box = async (variant: any) => {
      await render(<Button variant={variant}>Go</Button>);
      return button().props.className as string;
    };
    expect(await box("default")).toBe(await box("primary"));
    expect(await box("muted")).toBe(await box("normal"));
    expect(await box("destructive")).toBe(await box("danger"));
  });

  it("changes its box and its text while held", async () => {
    await render(<Button variant="danger">Delete</Button>);
    expect(screen.getByText("Delete").props.className).toContain("text-error");
    await fireEvent(button(), "pressIn");
    expect(button().props.className).toContain("bg-error");
    expect(screen.getByText("Delete").props.className).toContain(
      "text-content",
    );
    await fireEvent(button(), "pressOut");
    expect(button().props.className).toContain("bg-content");
  });

  it("keeps its label and size while busy, with a late spinner", async () => {
    jest.useFakeTimers();
    const onPress = jest.fn();
    await render(
      <Button loading onPress={onPress}>
        Save
      </Button>,
    );
    expect(button().props.accessibilityState).toEqual({
      busy: true,
      disabled: true,
    });
    expect(styleOf("Save").opacity).toBe(FADED);
    await act(async () => jest.advanceTimersByTime(BUSY_DELAY_MS + 1));
    // Still there and taking up its space, only not seen.
    expect(styleOf("Save").opacity).toBe(0);
    await fireEvent.press(button());
    expect(onPress).not.toHaveBeenCalled();
  });

  it("keeps its words with Reduce motion on", async () => {
    mockStill = true;
    jest.useFakeTimers();
    await render(<Button loading>Save</Button>);
    await act(async () => jest.advanceTimersByTime(BUSY_DELAY_MS + 1));
    expect(styleOf("Save").opacity).toBe(FADED);
  });

  it("can be read while off, in every theme", async () => {
    await render(<Button disabled>Save</Button>);
    expect(screen.getByText("Save").props.className).toContain(
      "text-primary-fg",
    );
    expect(styleOf("Save").opacity).toBe(FADED);
    for (const vars of Object.values(THEME_VARS)) {
      const text = blend(vars["primary-fg"], vars.primary, FADED);
      expect(contrastRatio(text, vars.primary)).toBeGreaterThanOrEqual(3);
    }
  });

  it("can be read while pressed or on, in every theme", async () => {
    await render(
      <Button variant="normal" active>
        Follow
      </Button>,
    );
    expect(screen.getByText("Follow").props.className).toContain(
      "text-primary-fg",
    );
    for (const vars of Object.values(THEME_VARS)) {
      const pairs = [
        ["primary-fg", "primary"],
        ["selected-fg", "selected"],
      ] as const;
      for (const [text, back] of pairs)
        expect(contrastRatio(vars[text], vars[back])).toBeGreaterThanOrEqual(3);
    }
  });

  it("gives short buttons a full finger to aim at", async () => {
    await render(
      <IconButton small icon={BellIcon} label="Alerts" onPress={() => {}} />,
    );
    expect(screen.getByLabelText("Alerts").props.hitSlop).toBe(8);
  });

  it("adds with words, or with a named plus in tight headers", async () => {
    const onPress = jest.fn();
    await render(<AddButton onPress={onPress}>Add host</AddButton>);
    expect(screen.getByText("Add host")).toBeTruthy();
    await render(
      <AddButton iconOnly onPress={onPress}>
        Add key
      </AddButton>,
    );
    expect(screen.queryByText("Add key")).toBeNull();
    await fireEvent.press(screen.getByLabelText("Add key"));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe("fields", () => {
  it("show the focus line, and the error line over it", async () => {
    await render(<Input testID="in" />);
    const box = () => screen.getByTestId("in").parent!.props.className;
    expect(box()).toContain("border-line");
    await fireEvent(screen.getByTestId("in"), "focus");
    expect(box()).toContain("border-focus");
    await render(
      <FormRow label="Port" error="Too high">
        <Input testID="bad" />
      </FormRow>,
    );
    expect(screen.getByTestId("bad").parent!.props.className).toContain(
      "border-error",
    );
  });

  it("bring up a keyboard in the app theme's tone", async () => {
    await render(<Input testID="in" />);
    const tone = () => screen.getByTestId("in").props.keyboardAppearance;
    expect(tone()).toBe("dark");
    mockDark = false;
    await render(<Input testID="in" />);
    expect(tone()).toBe("light");
    mockDark = true;
  });

  it("a password stays hidden until the eye is pressed", async () => {
    await render(<PasswordInput testID="pw" value="secret" />);
    expect(screen.getByTestId("pw").props.secureTextEntry).toBe(true);
    await fireEvent.press(screen.getByLabelText("Show password"));
    expect(screen.getByTestId("pw").props.secureTextEntry).toBe(false);
    expect(screen.getByLabelText("Hide password")).toBeTruthy();
  });

  it("a search box clears itself", async () => {
    const onChange = jest.fn();
    await render(<SearchBox value="web" onChangeText={onChange} />);
    await fireEvent.press(screen.getByLabelText("Clear"));
    expect(onChange).toHaveBeenCalledWith("");
    await render(<SearchBox value="" onChangeText={onChange} />);
    expect(screen.queryByLabelText("Clear")).toBeNull();
  });
});

describe("Select", () => {
  const options = (n: number) =>
    Array.from({ length: n }, (_, i) => ({
      value: `v${i}`,
      label: `Choice ${i}`,
    }));

  it("names itself after its row and picks from a sheet", async () => {
    const onChange = jest.fn();
    await render(
      <FormRow label="Folder">
        <Select options={options(3)} value="v1" onChange={onChange} />
      </FormRow>,
    );
    await fireEvent.press(screen.getByLabelText("Folder: Choice 1"));
    expect(screen.queryByLabelText("Search")).toBeNull();
    await fireEvent.press(screen.getByText("Choice 2"));
    expect(onChange).toHaveBeenCalledWith("v2");
  });

  it("gets a search box when the list is long", async () => {
    await render(
      <Select
        title="Host"
        options={options(9)}
        value={null}
        onChange={() => {}}
      />,
    );
    await fireEvent.press(screen.getByLabelText("Host: Choose"));
    await fireEvent.changeText(screen.getByLabelText("Search"), "choice 7");
    expect(screen.getByText("Choice 7")).toBeTruthy();
    expect(screen.queryByText("Choice 1")).toBeNull();
    await fireEvent.changeText(screen.getByLabelText("Search"), "nope");
    expect(screen.getByText("Nothing matches")).toBeTruthy();
  });
});

describe("toggles", () => {
  it("a switch and a checkbox flip and say their state", async () => {
    const onChange = jest.fn();
    await render(
      <Switch checked onChange={onChange} accessibilityLabel="Metrics" />,
    );
    const toggle = screen.getByRole("switch", { name: "Metrics" });
    expect(toggle.props.accessibilityState.checked).toBe(true);
    await fireEvent.press(toggle);
    expect(onChange).toHaveBeenCalledWith(false);
    await render(
      <Checkbox checked="mixed" onChange={onChange} accessibilityLabel="All" />,
    );
    const box = screen.getByRole("checkbox", { name: "All" });
    expect(box.props.accessibilityState.checked).toBe("mixed");
    await fireEvent.press(box);
    expect(onChange).toHaveBeenLastCalledWith(true);
  });

  it("a segmented control rounds only its two ends", async () => {
    const onChange = jest.fn();
    await render(
      <Segmented
        accessibilityLabel="Port"
        value="a"
        onChange={onChange}
        options={[
          { value: "a", label: "One" },
          { value: "b", label: "Two" },
          { value: "c", label: "Three" },
        ]}
      />,
    );
    const [one, two, three] = screen
      .getAllByRole("radio")
      .map((r) => r.props.className as string);
    expect(one).toContain("rounded-l-control border-l");
    expect(one).not.toContain("rounded-r");
    expect(two).not.toContain("rounded");
    expect(three).toContain("rounded-r-control");
    await fireEvent.press(screen.getByRole("radio", { name: "Two" }));
    expect(onChange).toHaveBeenCalledWith("b");
  });
});
