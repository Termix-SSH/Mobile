import fs from "node:fs";
import path from "node:path";
import { BUILTIN_THEMES, THEME_VARS } from "@/constants/theme";

const {
  render,
  resourceName,
  drawables,
} = require("../../scripts/generate-widget-themes.cjs");

test("every app theme has Android widget drawables", () => {
  const files = render();
  for (const id of Object.keys(THEME_VARS)) {
    const name = resourceName(id);
    expect(files).toHaveProperty([`termix_widget_background_${name}.xml`]);
    expect(files).toHaveProperty([`termix_widget_card_${name}.xml`]);
  }
});

test("the checked in drawables match the themes (run npm run widget-themes)", () => {
  for (const [file, content] of Object.entries(render())) {
    expect(fs.readFileSync(path.join(drawables, file), "utf8")).toBe(content);
  }
});

test("the drawables use the app's own colors", () => {
  const files = render();
  const { tokens } = BUILTIN_THEMES.nord;
  expect(files["termix_widget_background_nord.xml"]).toContain(tokens.content);
  expect(files["termix_widget_card_nord.xml"]).toContain(tokens.frame);
});

test("theme ids become valid resource names", () => {
  expect(resourceName("tokyo-night")).toBe("tokyo_night");
  expect(resourceName("one-dark")).toBe("one_dark");
});
