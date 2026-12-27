import fs from "node:fs";
import path from "node:path";
import resolveConfig from "tailwindcss/resolveConfig";
import core from "@/constants/core-tokens.json";
import { TERMINAL_THEMES } from "@/constants/terminal-themes";
import {
  BUILTIN_THEMES,
  DEFAULT_THEME,
  THEMES,
  THEME_IS_DARK,
  THEME_SWATCHES,
  THEME_VARS,
  hexToRgbTriplet,
  isThemeId,
  resolveTheme,
  themeFromFile,
  tripletToHex,
  withAccent,
  type ConcreteThemeId,
} from "@/constants/theme";
import { THEME_LABELS } from "@/constants/theme-labels";
import { styleVars, TOKENS } from "@/constants/theme-tokens";
import { parseThemeFile } from "@/constants/theme-file";
import { SIZES, SPACE, hitSlopFor } from "@/constants/tokens";

const { renderCss } = require("../../scripts/sync-theme-tokens.cjs");

const IDS = Object.keys(BUILTIN_THEMES) as ConcreteThemeId[];
const NAMES = Object.keys(THEME_VARS.dark).sort();

test("system, dark, light and every core preset can be picked", () => {
  expect(core.presets.map((p) => p.id)).toEqual(
    expect.arrayContaining(["midnight", "black", "github-light", "nord"]),
  );
  expect(THEMES).toEqual([
    "system",
    "dark",
    "light",
    ...core.presets.map((p) => p.id),
  ]);
  for (const id of THEMES) expect(THEME_LABELS[id]).toBeTruthy();
  for (const { id, name } of core.presets)
    expect(THEME_LABELS[id as ConcreteThemeId]).toBe(name);
  for (const id of IDS) {
    for (const color of Object.values(THEME_SWATCHES[id]))
      expect(color).toMatch(/^#[0-9a-f]{6}$/);
  }
});

test("a theme saved before 2.2 opens its preset", () => {
  const old = [
    "dracula",
    "catppuccin",
    "nord",
    "solarized",
    "tokyo-night",
    "one-dark",
    "gruvbox",
  ];
  for (const id of old) {
    expect(isThemeId(id)).toBe(true);
    const preset = core.presets.find((p) => p.id === id)!;
    const theme = BUILTIN_THEMES[resolveTheme(id as ConcreteThemeId, "light")];
    expect(theme.id).toBe(id);
    expect(theme.tokens).toEqual(preset.tokens);
  }
  for (const id of ["system", "dark", "light"])
    expect(isThemeId(id)).toBe(true);
  expect(isThemeId("gone")).toBe(false);
  expect(isThemeId(null)).toBe(false);
});

test("every theme has every core token and the same variables", () => {
  for (const id of IDS) {
    const { tokens, vars, terminal } = BUILTIN_THEMES[id];
    expect(Object.keys(tokens)).toEqual(TOKENS.map((token) => token.name));
    expect(Object.keys(vars).sort()).toEqual(NAMES);
    expect(TERMINAL_THEMES[terminal]).toBeDefined();
    for (const value of Object.values(vars)) {
      const parts = value.split(" ").map(Number);
      expect(parts).toHaveLength(3);
      for (const n of parts)
        expect(Number.isInteger(n) && n >= 0 && n <= 255).toBe(true);
    }
  }
});

test("a theme is dark or light by its base", () => {
  for (const { id, base } of core.presets)
    expect(THEME_IS_DARK[id as ConcreteThemeId]).toBe(base === "dark");
  expect(THEME_IS_DARK.dark).toBe(true);
  expect(THEME_IS_DARK.light).toBe(false);
});

test("system is the default and follows the OS", () => {
  expect(DEFAULT_THEME).toBe("system");
  expect(resolveTheme("system", "light")).toBe("light");
  expect(resolveTheme("system", "dark")).toBe("dark");
  expect(resolveTheme("system", null)).toBe("dark");
  expect(resolveTheme("nord", "light")).toBe("nord");
});

test("an accent changes only the accent, its marks and the focus ring", () => {
  const theme = BUILTIN_THEMES.nord;
  const picked = withAccent(theme, "#f59145");
  const changed = TOKENS.map((token) => token.name).filter(
    (name) => picked.tokens[name] !== theme.tokens[name],
  );
  expect(changed.sort()).toEqual(["accent", "accent-fg", "focus"]);
  expect(withAccent(theme, null)).toBe(theme);
  expect(withAccent(theme, "nope")).toBe(theme);
});

test("a theme file draws over its base", () => {
  const parsed = parseThemeFile({
    format: core.themeFormat,
    name: "Mine",
    base: "light",
    tokens: { content: "#fffff0", "radius-control": 0 },
  });
  if (!parsed.ok) throw new Error(parsed.error);
  const theme = themeFromFile(parsed.theme);
  expect(theme.id).toBe("file");
  expect(theme.vars.content).toBe("255 255 240");
  expect(theme.vars.fg).toBe(THEME_VARS.light.fg);
  expect(styleVars(theme.tokens)["--radius-control"]).toBe(0);
});

test("hex and triplet helpers round trip", () => {
  expect(hexToRgbTriplet("#f59145")).toBe("245 145 69");
  expect(hexToRgbTriplet("fff")).toBe("255 255 255");
  expect(hexToRgbTriplet("nope")).toBeNull();
  expect(tripletToHex("245 145 69")).toBe("#f59145");
  expect(tripletToHex("0 1 2")).toBe("#000102");
});

test("global.css starts from the tokens (run npm run sync:theme-tokens)", () => {
  const css = fs.readFileSync(path.join(__dirname, "../../global.css"), "utf8");
  expect(renderCss(css)).toBe(css);
});

test("sizes come from core and every control reaches the touch size", () => {
  expect(Object.values(SPACE)).toEqual([4, 8, 12, 16, 24]);
  expect(SIZES.touch).toBe(44);
  for (const height of [SIZES.control, SIZES.row, SIZES.statusBar, 44, 60])
    expect(height + 2 * hitSlopFor(height)).toBeGreaterThanOrEqual(44);
  expect(hitSlopFor(60)).toBe(0);
});

test("the store slides can load the theme without the app", () => {
  const source = fs.readFileSync(
    path.join(__dirname, "../../src/constants/theme.ts"),
    "utf8",
  );
  expect(source).not.toMatch(/from "@\//);
});

test("Tailwind only has token values, its own scales are off", () => {
  const theme = resolveConfig(require("../../tailwind.config.js")).theme;
  const names = (group: string, cut = "") =>
    TOKENS.filter((token) => token.group === group).map((token) =>
      token.name.replace(cut, ""),
    );
  expect(Object.keys(theme.spacing).sort()).toEqual(
    ["0", ...names("spacing", "space-"), ...names("sizes")].sort(),
  );
  expect(Object.keys(theme.borderRadius).sort()).toEqual(
    names("corners", "radius-").sort(),
  );
  expect(Object.keys(theme.colors).sort()).toEqual(
    [
      "transparent",
      ...TOKENS.filter((t) => t.kind === "color").map((t) => t.name),
    ].sort(),
  );
  expect(Object.keys(theme.fontSize)).toEqual([
    "small",
    "normal",
    "medium",
    "large",
    "title",
  ]);
});
