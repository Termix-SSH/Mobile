import { ACCENT_SWATCHES, markOn } from "@/constants/accent";
import {
  blend,
  contrastRatio,
  lowContrastPairs,
  readableOn,
  TEXT_PAIRS,
} from "@/constants/contrast";
import {
  BUILTIN_THEMES,
  hexToRgbTriplet,
  THEME_VARS,
  withAccent,
} from "@/constants/theme";

const AA = 4.5;
const themes = Object.entries(THEME_VARS);

test("the math matches known WCAG values", () => {
  expect(contrastRatio("0 0 0", "255 255 255")).toBeCloseTo(21, 1);
  expect(contrastRatio("255 255 255", "255 255 255")).toBe(1);
  expect(blend("0 0 0", "255 255 255", 0.5)).toBe("128 128 128");
});

test.each(Object.values(BUILTIN_THEMES))(
  "$id: core's text pairs read with its own accent and any picked one",
  (theme) => {
    expect(TEXT_PAIRS.length).toBeGreaterThan(5);
    for (const accent of [null, ...ACCENT_SWATCHES, "#ffffff", "#000000"])
      expect(lowContrastPairs(withAccent(theme, accent).vars)).toEqual([]);
  },
);

test("marks on an accent show at 3 to 1 or more", () => {
  for (const accent of [...ACCENT_SWATCHES, "#ffffff", "#facc15"])
    expect(
      contrastRatio(hexToRgbTriplet(markOn(accent))!, hexToRgbTriplet(accent)!),
    ).toBeGreaterThanOrEqual(3);
});

test.each(themes)("%s: body and muted text read on every surface", (_, v) => {
  for (const surface of ["content", "frame", "group", "field"]) {
    expect(contrastRatio(v.fg, v[surface])).toBeGreaterThanOrEqual(AA);
    expect(contrastRatio(v["fg-dim"], v[surface])).toBeGreaterThanOrEqual(AA);
  }
});

test("a color that already reads is kept as is", () => {
  expect(readableOn("0 0 0", "255 255 255")).toBe("0 0 0");
  const fixed = readableOn("255 255 0", "255 255 255");
  expect(fixed).not.toBe("255 255 0");
  expect(contrastRatio(fixed, "255 255 255")).toBeGreaterThanOrEqual(AA);
});
