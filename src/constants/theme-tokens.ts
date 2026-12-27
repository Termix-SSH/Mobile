/**
 * Core's theme tokens, from core-tokens.json (npm run sync:theme-tokens), and
 * the NativeWind variables made from them. Plain data and math only: scripts
 * load this file too.
 */

import core from "./core-tokens.json";
import { blend, hexToRgbTriplet } from "./contrast";

export type TokenKind = "color" | "length" | "number" | "font" | "shadow";
export type TokenValue = string | number;
export type ThemeBase = "dark" | "light";
export type TokenMap = Readonly<Record<string, TokenValue>>;

export interface TokenDef {
  name: string;
  group: string;
  kind: TokenKind;
  dark: TokenValue;
  light: TokenValue;
  min?: number;
  max?: number;
  use: string;
}

export interface ThemePreset {
  id: string;
  name: string;
  base: ThemeBase;
  /** The terminal scheme it brings, a key of TERMINAL_THEMES. */
  terminal: string;
  /** Every token, resolved over the base. */
  tokens: TokenMap;
}

export const TOKENS = core.tokens as readonly TokenDef[];
export const TOKENS_BY_NAME: ReadonlyMap<string, TokenDef> = new Map(
  TOKENS.map((token) => [token.name, token]),
);
export const TOKEN_ALIASES: ReadonlyMap<string, string> = new Map(
  Object.entries(core.aliases as Record<string, string>),
);
export const PRESETS = core.presets as unknown as readonly ThemePreset[];

/** Every token's value for a base, with a theme's own changes on top. */
export function resolveTokens(
  base: ThemeBase,
  changes: TokenMap = {},
): Record<string, TokenValue> {
  const out: Record<string, TokenValue> = {};
  for (const token of TOKENS) {
    out[token.name] = changes[token.name] ?? token[base];
  }
  return out;
}

/** Full variable set keyed by name (without the leading --). */
export type ThemeVars = Record<string, string>;

const COLOR_TOKENS = TOKENS.filter((token) => token.kind === "color");

/** "#rrggbb" or "#rrggbbaa" as a triplet and its alpha. */
function readHex(value: TokenValue): { triplet: string; alpha: number } {
  const hex = String(value);
  return {
    triplet: hexToRgbTriplet(hex.slice(0, 7)) ?? "0 0 0",
    alpha: hex.length === 9 ? parseInt(hex.slice(7), 16) / 255 : 1,
  };
}

/**
 * Colors as "R G B" triplets, for vars() and Tailwind's
 * rgb(var(--name) / <alpha-value>). A see through color is laid on the content
 * color, except the overlay, which keeps its alpha in overlay-alpha.
 */
export function themeVars(tokens: TokenMap): ThemeVars {
  const content = readHex(tokens.content).triplet;
  const vars: ThemeVars = {};
  for (const { name } of COLOR_TOKENS) {
    const { triplet, alpha } = readHex(tokens[name]);
    vars[name] =
      name === "overlay" || name === "content"
        ? triplet
        : blend(triplet, content, alpha);
  }
  return vars;
}

export function overlayAlpha(tokens: TokenMap): number {
  return Math.round(readHex(tokens.overlay).alpha * 100) / 100;
}

/** The corner tokens, which themes may change. Sizes stay the phone's own. */
export function cornerVars(tokens: TokenMap): Record<string, number> {
  const out: Record<string, number> = {};
  for (const token of TOKENS) {
    if (token.group === "corners") out[token.name] = Number(tokens[token.name]);
  }
  return out;
}

/** The style variables a theme sets on the root view, by CSS name. */
export function styleVars(tokens: TokenMap): Record<string, string | number> {
  const all = {
    ...themeVars(tokens),
    "overlay-alpha": overlayAlpha(tokens),
    ...cornerVars(tokens),
  };
  return Object.fromEntries(
    Object.entries(all).map(([name, value]) => [`--${name}`, value]),
  );
}

/** What global.css starts from before the app picks a theme. */
export function baseVars(base: ThemeBase): Record<string, string> {
  const corners = new Set(Object.keys(cornerVars(resolveTokens(base))));
  return Object.fromEntries(
    Object.entries(styleVars(resolveTokens(base))).map(([name, value]) => [
      name,
      corners.has(name.slice(2)) ? `${value}px` : String(value),
    ]),
  );
}
