import { rowInset } from "@/features/file-manager/list/FileRow";
import { SIZES, SPACE } from "@/constants/tokens";

test("the table head follows the rows when selecting swaps the menu for a checkbox", () => {
  const idle = rowInset(false);
  const selecting = rowInset(true);
  expect(selecting.left - idle.left).toBe(SIZES.icon + SPACE[3]);
  expect(idle.right - selecting.right).toBe(SIZES.touch + SPACE[2]);
});
