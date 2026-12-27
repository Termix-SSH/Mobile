import { render, screen } from "@testing-library/react-native";
import { Sparkline } from "@/ui";

jest.mock("@/contexts/ThemeContext", () => ({
  useThemeColor: () => (token: string) => token,
}));

test("bars scale to the top of the scale and color by how full", async () => {
  await render(
    <Sparkline
      data={[50, 100]}
      max={100}
      height={20}
      byState
      label="CPU over time"
    />,
  );
  const bars = screen.getByLabelText("CPU over time").children as unknown as {
    props: { style: { height: number; backgroundColor: string } };
  }[];
  expect(bars.map((b) => b.props.style.height)).toEqual([10, 20]);
  expect(bars[1].props.style.backgroundColor).toBe("error");
});
