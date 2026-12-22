import fs from "node:fs";
import path from "node:path";
import { BUILTIN_THEMES, tripletToHex } from "@/constants/theme";
import { widgetPalette } from "@/widgets/palette";

const generator = require("../../scripts/generate-widget-themes.cjs");

const files: Record<string, string> = generator.render();
const res = "android/src/main/res";
const read = (file: string) =>
  fs.readFileSync(path.join(generator.moduleDir, file), "utf8");
const native = (file: string) =>
  read(`android/src/main/java/expo/modules/termixwidgets/${file}`);

test("every generated file is committed as generated", () => {
  for (const [file, content] of Object.entries(files)) {
    expect([file, read(file)]).toEqual([file, content]);
  }
});

test("every app theme has a drawable pair from its own tokens", () => {
  for (const [id, theme] of Object.entries(BUILTIN_THEMES)) {
    const name = generator.resourceName(id);
    const background =
      files[`${res}/drawable/termix_widget_background_${name}.xml`];
    const card = files[`${res}/drawable/termix_widget_card_${name}.xml`];
    const { content, frame, line } = theme.tokens;
    expect(background).toContain(`<solid android:color="${content}" />`);
    expect(background).toContain(`android:color="${line}"`);
    expect(card).toContain(`<solid android:color="${frame}" />`);
    expect(card).toContain(`android:radius="${theme.tokens["radius-card"]}dp"`);
  }
});

test("no drawable is left over from a theme that is gone", () => {
  const committed = fs
    .readdirSync(path.join(generator.moduleDir, res, "drawable"))
    .filter((file) => /^termix_widget_(background|card)/.test(file));
  const generated = Object.keys(files)
    .filter((file) => file.includes("/drawable/"))
    .map((file) => path.basename(file));
  expect(committed.sort()).toEqual(generated.sort());
});

test("the values without a snapshot are core's dark tokens", () => {
  const colors = files[`${res}/values/termix_widget_colors.xml`];
  const swift = files["ios/widget/WidgetTokens.swift"];
  const dark = BUILTIN_THEMES.dark;
  for (const [name, token] of Object.entries(
    generator.COLORS as Record<string, string>,
  )) {
    const hex = tripletToHex(dark.vars[token]);
    expect(colors).toContain(
      `<color name="termix_widget_${name}">${hex}</color>`,
    );
    expect(swift).toContain(`static let ${name} = "${hex}"`);
  }
});

test("the palette the app publishes matches the generated tokens", () => {
  for (const [id, theme] of Object.entries(BUILTIN_THEMES)) {
    const palette = widgetPalette(theme);
    const tokens = generator.themes()[id];
    for (const key of ["content", "frame", "line", "fg", "ok", "warn"]) {
      expect(palette[key as "fg"]).toBe(tokens[key]);
    }
    expect(palette.dim).toBe(tokens["fg-dim"]);
    expect(palette.error).toBe(tokens.error);
    expect(palette.radiusCard).toBe(tokens["radius-card"]);
  }
});

test("native code takes its colors from the generated files", () => {
  const accent = String(BUILTIN_THEMES.dark.tokens.accent);
  expect(native("WidgetSnapshot.kt")).toContain(`DEFAULT_ACCENT = "${accent}"`);
  const sources = [
    native("WidgetTheme.kt"),
    read("ios/widget/WidgetTheme.swift"),
    ...fs
      .readdirSync(path.join(generator.moduleDir, res, "layout"))
      .map((file) => read(`${res}/layout/${file}`)),
  ];
  for (const source of sources) {
    expect(source).not.toMatch(/#[0-9a-fA-F]{6}|0xFF[0-9A-F]{6}/);
  }
});

test("theme ids become valid resource names", () => {
  expect(generator.resourceName("tokyo-night")).toBe("tokyo_night");
  expect(generator.resourceName("one-dark")).toBe("one_dark");
});
