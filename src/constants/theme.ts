/**
 * The app's themes: Dark, Light and core's presets, all from core's tokens
 * (core-tokens.json, npm run sync:theme-tokens).
 */

import { accentTokens } from "./accent";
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
export { styleVars, type ThemeVars } from "./theme-tokens";

/** Core's theme ids. The presets kept the ids the app saved before 2.2. */
export type ConcreteThemeId =
  | "dark"
  | "light"
  | "ayu-dark"
  | "black"
  | "catppuccin"
  | "catppuccin-latte"
  | "colorblind-dark"
  | "colorblind-light"
  | "dracula"
  | "everforest"
  | "github-dark"
  | "github-light"
  | "gruvbox"
  | "gruvbox-light"
  | "high-contrast-dark"
  | "high-contrast-light"
  | "kanagawa"
  | "midnight"
  | "monokai"
  | "night-owl"
  | "nord"
  | "one-dark"
  | "one-light"
  | "original-dark"
  | "original-light"
  | "rose-pine"
  | "rose-pine-dawn"
  | "solarized"
  | "solarized-light"
  | "synthwave"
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

/** Core's own accent, for places that have no theme at hand. */
export const DEFAULT_ACCENT = String(BUILTIN_THEMES.dark.tokens.accent);
