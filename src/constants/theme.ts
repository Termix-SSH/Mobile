/**
 * The app's themes: Dark, Light and core's presets, all from core's tokens
 * (core-tokens.json, npm run sync:theme-tokens).
 */

import { t } from "@/i18n";
import { accentTokens } from "./accent";
import { blend, readableOn } from "./contrast";
import type { ThemeFile } from "./theme-file";
import {
  PRESETS,
  resolveTokens,
  themeVars,
  type ThemeBase,
  type ThemeVars,
  type TokenMap,
} from "./theme-tokens";

export { hexToRgbTriplet } from "./contrast";
export { styleVars, textTokens, type ThemeVars } from "./theme-tokens";

/** Core's theme ids. The presets kept the ids the app saved before 2.2. */
export type ConcreteThemeId =
  | "dark"
  | "light"
  | "catppuccin"
  | "colorblind-dark"
  | "colorblind-light"
  | "dracula"
  | "gruvbox"
  | "high-contrast-dark"
  | "high-contrast-light"
  | "nord"
  | "one-dark"
  | "original-dark"
  | "original-light"
  | "solarized"
  | "tokyo-night";

export type ThemeId = "system" | ConcreteThemeId;

/** What the app draws with: a built in theme or one a server sent. */
export interface AppTheme {
  /** A built in id, or "file" for a theme file. */
  id: ConcreteThemeId | "file";
  base: ThemeBase;
  tokens: TokenMap;
  vars: ThemeVars;
  /** The terminal scheme "Follows app theme" uses. */
  terminal: string;
}

const baseTerminal = (base: ThemeBase) =>
  base === "light" ? "termixLight" : "termixDark";

function makeTheme(
  id: AppTheme["id"],
  base: ThemeBase,
  tokens: TokenMap,
  terminal = baseTerminal(base),
): AppTheme {
  return { id, base, tokens, vars: themeVars(tokens), terminal };
}

/** Every built in theme, in picker order. */
export const BUILTIN_THEMES = Object.fromEntries(
  [
    makeTheme("dark", "dark", resolveTokens("dark")),
    makeTheme("light", "light", resolveTokens("light")),
    ...PRESETS.map((p) =>
      makeTheme(p.id as ConcreteThemeId, p.base, p.tokens, p.terminal),
    ),
  ].map((theme) => [theme.id, theme]),
) as Record<ConcreteThemeId, AppTheme>;

const IDS = Object.keys(BUILTIN_THEMES) as ConcreteThemeId[];

function eachTheme<T>(
  pick: (theme: AppTheme) => T,
): Record<ConcreteThemeId, T> {
  return Object.fromEntries(
    IDS.map((id) => [id, pick(BUILTIN_THEMES[id])]),
  ) as Record<ConcreteThemeId, T>;
}

/** The variables of each built in theme, with its own accent. */
export const THEME_VARS = eachTheme((theme) => theme.vars);

/** Whether a theme is dark (drives the status bar and keyboards). */
export const THEME_IS_DARK = eachTheme((theme) => theme.base === "dark");

/** Follows the phone between Dark and Light, like a new Termix install. */
export const DEFAULT_THEME: ThemeId = "system";

/** Picker order. "system" follows the OS light or dark setting. */
export const THEMES: ThemeId[] = ["system", ...IDS];

export function isThemeId(value: unknown): value is ThemeId {
  return THEMES.includes(value as ThemeId);
}

export interface ThemeSwatch {
  background: string;
  panel: string;
  text: string;
  accent: string;
}

/** Picker swatches, from the tokens. */
export const THEME_SWATCHES: Record<ConcreteThemeId, ThemeSwatch> = eachTheme(
  ({ tokens }) => ({
    background: String(tokens.content),
    panel: String(tokens.frame),
    text: String(tokens.fg),
    accent: String(tokens.accent),
  }),
);

export function resolveTheme(
  theme: ThemeId,
  systemScheme: string | null | undefined,
): ConcreteThemeId {
  if (theme !== "system" && BUILTIN_THEMES[theme]) return theme;
  return systemScheme === "light" ? "light" : "dark";
}

/** A theme file on the app's tokens. Clean it with parseThemeFile first. */
export function themeFromFile(file: ThemeFile): AppTheme {
  return makeTheme("file", file.base, resolveTokens(file.base, file.tokens));
}

/** The theme with another accent. None keeps the theme's own. */
export function withAccent(theme: AppTheme, accent: string | null): AppTheme {
  const changes = accentTokens(accent);
  if (!Object.keys(changes).length) return theme;
  return makeTheme(
    theme.id,
    theme.base,
    { ...theme.tokens, ...changes },
    theme.terminal,
  );
}

/** "245 145 69" -> "#f59145". */
export function tripletToHex(triplet: string): string {
  return (
    "#" +
    triplet
      .split(" ")
      .map((n) => Number(n).toString(16).padStart(2, "0"))
      .join("")
  );
}

export const THEME_LABELS: Record<ThemeId, string> = {
  system: t("constants.theme.system"),
  light: t("constants.theme.light"),
  dark: t("constants.theme.dark"),
  catppuccin: "Catppuccin",
  dracula: "Dracula",
  gruvbox: "Gruvbox",
  nord: "Nord",
  "one-dark": "One Dark",
  solarized: "Solarized",
  "tokyo-night": "Tokyo Night",
  "high-contrast-dark": t("constants.theme.highContrastDark"),
  "high-contrast-light": t("constants.theme.highContrastLight"),
  "colorblind-dark": t("constants.theme.colorblindDark"),
  "colorblind-light": t("constants.theme.colorblindLight"),
  "original-dark": t("constants.theme.originalDark"),
  "original-light": t("constants.theme.originalLight"),
};

/** Core's own accent, for places that have no theme at hand. */
export const DEFAULT_ACCENT = String(BUILTIN_THEMES.dark.tokens.accent);

export interface UiColors {
  background: string;
  surface: string;
  card: string;
  muted: string;
  active: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  brand: string;
  success: string;
  warning: string;
  destructive: string;
  terminal: string;
}

/** Theme colors as hex, for style props. Takes a theme or a built in id. */
export function uiColorsFor(
  theme: AppTheme | ConcreteThemeId,
  accent: string | null = null,
): UiColors {
  const base = typeof theme === "string" ? BUILTIN_THEMES[theme] : theme;
  const v = withAccent(base, accent).vars;
  const hex = (token: string) => tripletToHex(v[token]);
  return {
    background: hex("content"),
    surface: hex("frame"),
    card: hex("frame"),
    muted: hex("hover"),
    active: hex("hover"),
    border: hex("line"),
    text: hex("fg"),
    textMuted: hex("fg-dim"),
    // Faded, but never under 4.5:1.
    textFaint: tripletToHex(
      readableOn(blend(v["fg-dim"], v.content, 0.7), v.content),
    ),
    brand: hex("accent"),
    success: hex("ok"),
    warning: hex("warn"),
    destructive: hex("error"),
    terminal: hex("content"),
  };
}
