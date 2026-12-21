import { StyleSheet } from "react-native";
import { render, screen } from "@testing-library/react-native";
import { Text } from "@/ui/Text";

jest.mock("react-native/Libraries/Utilities/Platform", () => {
  const Platform = {
    OS: "android",
    Version: 35,
    constants: {},
    isTesting: true,
    select: (o: Record<string, unknown>) =>
      "android" in o ? o.android : o.default,
  };
  return { __esModule: true, default: Platform, ...Platform };
});

const styleOf = (text: string) =>
  StyleSheet.flatten(screen.getByText(text).props.style);

// With a family name React Native draws 600 as regular on Android.
test("strong text has a weight and no family name", async () => {
  await render(<Text weight="strong">Save</Text>);
  expect(styleOf("Save").fontWeight).toBe("600");
  expect(styleOf("Save").fontFamily).toBeUndefined();
});

test("labels get room for their last word, unless they set padding", async () => {
  await render(<Text>App lock</Text>);
  expect(styleOf("App lock").paddingRight).toBe(1);
  await render(<Text className="px-3">Padded</Text>);
  expect(styleOf("Padded").paddingRight).toBeUndefined();
});
