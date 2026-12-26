import { fireEvent, render, screen } from "@testing-library/react-native";
import { HostListSheets } from "@/screens/hosts/HostListSheets";

jest.mock("@/contexts/ThemeContext", () => ({
  useTheme: () => ({ isDark: true }),
  useThemeColor: () => () => "gray",
}));

const view = (isFilterActive: boolean) =>
  ({
    isFilterActive,
    clearFilters: jest.fn(),
    filterGroups: [],
    allTags: [],
    filterState: {},
  }) as any;

it("keeps the clear row in place, off until a filter is picked", async () => {
  const off = view(false);
  await render(
    <HostListSheets sheet="filter" onClose={jest.fn()} view={off} />,
  );
  await fireEvent.press(screen.getByText("Clear all filters"));
  expect(off.clearFilters).not.toHaveBeenCalled();

  const on = view(true);
  await screen.rerender(
    <HostListSheets sheet="filter" onClose={jest.fn()} view={on} />,
  );
  await fireEvent.press(screen.getByText("Clear all filters"));
  expect(on.clearFilters).toHaveBeenCalled();
});
