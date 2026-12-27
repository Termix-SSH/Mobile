import { SLIDES } from "../../store/captions";
import { palette } from "../../store/render/palette";
import { THEMES } from "@/constants/theme";
import { THEME_SHOTS } from "../../store/devices";

test("every theme gives the slides real colors", () => {
  for (const theme of THEMES.filter((id) => id !== "system")) {
    const { background, foreground, muted, border, accent } = palette(theme);
    for (const color of [background, foreground, muted, border, accent]) {
      expect(color).toMatch(/^#[0-9a-f]{6}([0-9a-f]{2})?$/i);
    }
  }
});

test("the themes slide shows themes that exist", () => {
  for (const theme of THEME_SHOTS) expect(THEMES).toContain(theme);
});

test("an accent with no hash still works", () => {
  expect(palette("light", "4caf50").accent).toBe("#4caf50");
});

test("the themes slide has the right number of themes", () => {
  const count = THEMES.filter((id) => id !== "system").length;
  const slide = SLIDES.find((s) => s.id === "themes")!;
  expect(slide.subtitle).toContain(`${count} themes`);
});
