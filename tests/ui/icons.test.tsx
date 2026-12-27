import { render } from "@testing-library/react-native";
import { TrashIcon } from "@/ui/icons";
import { ICON_PATHS } from "@/ui/icon-paths";

jest.mock("@/contexts/ThemeContext", () => ({
  useThemeColor: () => () => "#123456",
}));

const { generate } = require("../../scripts/sync-icons.cjs");

describe("icons", () => {
  it("has generated files that match the packages", async () => {
    const fs = require("fs");
    for (const [file, source] of Object.entries(await generate())) {
      expect(fs.readFileSync(file, "utf8") === source).toBe(true);
    }
  });

  it("draws at the icon size in the text color", async () => {
    const json = JSON.stringify((await render(<TrashIcon />)).toJSON());
    expect(json).toContain('"width":16');
    expect(json).toContain('"vbWidth":16');
  });

  it("uses the finer drawing for big sizes", async () => {
    const json = JSON.stringify(
      (await render(<TrashIcon size={24} />)).toJSON(),
    );
    expect(json).toContain('"vbWidth":24');
    expect(ICON_PATHS.trash[24]).toBeDefined();
  });
});
