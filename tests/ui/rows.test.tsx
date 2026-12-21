import { render, screen } from "@testing-library/react-native";
import { AccordionSection, SectionCard, SettingRow } from "@/ui";
import { paddingOf } from "@/ui/row";

jest.mock("@/contexts/ThemeContext", () => ({
  useThemeColor: () => (token: string) => token,
}));

/** The classes of the row around a label. */
function rowClass(label: string): string {
  let node = screen.getByText(label).parent;
  while (node && !/min-h-/.test(node.props.className ?? "")) node = node.parent;
  return node!.props.className;
}

test("rows know which padding they are in", () => {
  expect(paddingOf("px-3")).toBe("rows");
  expect(paddingOf("gap-3 p-3")).toBe("form");
  expect(paddingOf("")).toBeNull();
});

test("a setting row reaches the sides of a card and draws its line", async () => {
  await render(
    <SectionCard title="Look">
      <SettingRow label="Density">{null}</SettingRow>
    </SectionCard>,
  );
  expect(rowClass("Density")).toContain("-mx-3");
  expect(rowClass("Density")).toContain("border-b");
});

test("between form fields it is a plain line of the form", async () => {
  await render(
    <AccordionSection label="Advanced" defaultOpen>
      <SettingRow label="Keep open">{null}</SettingRow>
    </AccordionSection>,
  );
  expect(rowClass("Keep open")).not.toMatch(/border-b|-mx-3|py-2/);
});
