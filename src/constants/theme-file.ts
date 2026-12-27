/**
 * Port of core's src/ui/theme/theme-file.ts: a theme file someone made, sent by
 * the server. It is untrusted, so every value is read by its kind and written
 * back out by us, and unknown names are dropped.
 */

import core from "./core-tokens.json";
import {
  TOKEN_ALIASES,
  TOKENS_BY_NAME,
  type ThemeBase,
  type TokenDef,
  type TokenValue,
} from "./theme-tokens";

export const THEME_FORMAT = core.themeFormat;
export const THEME_FILE_MAX_BYTES = core.themeMaxBytes;

export interface ThemeFile {
  format: number;
  name: string;
  author?: string;
  base: ThemeBase;
  tokens: Record<string, TokenValue>;
}

export type ThemeFileError =
  "too-big" | "not-json" | "not-object" | "bad-format" | "newer-format";

export type ThemeParseResult =
  | { ok: true; theme: ThemeFile; dropped: string[] }
  | { ok: false; error: ThemeFileError };

const NAME_MAX = 60;

function byteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

function plainText(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .trim()
    .slice(0, max);
}

function hex2(n: number): string {
  return Math.round(Math.min(255, Math.max(0, n)))
    .toString(16)
    .padStart(2, "0");
}

/** A color as #rrggbb or #rrggbbaa, from hex or rgb() only. */
export function cleanColor(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim().toLowerCase();
  const hex = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/.exec(text);
  if (hex) {
    const digits = hex[1];
    if (digits.length > 4) return `#${digits}`;
    return `#${[...digits].map((d) => d + d).join("")}`;
  }
  const rgb =
    /^rgba?\(\s*(\d{1,3}(?:\.\d+)?)\s*[, ]\s*(\d{1,3}(?:\.\d+)?)\s*[, ]\s*(\d{1,3}(?:\.\d+)?)\s*(?:[,/]\s*(\d*\.?\d+)(%?)\s*)?\)$/.exec(
      text,
    );
  if (!rgb) return null;
  const [r, g, b] = [rgb[1], rgb[2], rgb[3]].map(Number);
  if ([r, g, b].some((n) => n > 255)) return null;
  let out = `#${hex2(r)}${hex2(g)}${hex2(b)}`;
  if (rgb[4] !== undefined) {
    const alpha = rgb[5] ? Number(rgb[4]) / 100 : Number(rgb[4]);
    if (!(alpha >= 0 && alpha <= 1)) return null;
    if (alpha < 1) out += hex2(alpha * 255);
  }
  return out;
}

function cleanNumber(value: unknown, def: TokenDef): number | null {
  const n =
    typeof value === "number"
      ? value
      : typeof value === "string" && /^-?\d+(\.\d+)?$/.test(value.trim())
        ? Number(value)
        : Number.NaN;
  if (!Number.isFinite(n)) return null;
  const min = def.min ?? n;
  const max = def.max ?? n;
  return Math.round(Math.min(max, Math.max(min, n)) * 100) / 100;
}

const GENERIC_FONTS = new Set([
  "serif",
  "sans-serif",
  "monospace",
  "cursive",
  "fantasy",
  "system-ui",
  "ui-serif",
  "ui-sans-serif",
  "ui-monospace",
  "ui-rounded",
  "-apple-system",
  "blinkmacsystemfont",
]);

const FONT_NAME = /^[A-Za-z0-9][A-Za-z0-9 _.-]{0,63}$/;

/** A font list of plain family names, quoted by us. */
export function cleanFont(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 400) return null;
  const parts = value.split(",").map((part) => part.trim());
  if (parts.length === 0 || parts.length > 12) return null;
  const out: string[] = [];
  for (const raw of parts) {
    const name = raw.replace(/^(["'])(.*)\1$/, "$2").trim();
    if (GENERIC_FONTS.has(name.toLowerCase()) && name === raw) {
      out.push(name);
      continue;
    }
    if (!FONT_NAME.test(name) || /\b(url|var|expression|import)\b/i.test(name))
      return null;
    out.push(`"${name}"`);
  }
  return out.join(", ");
}

/** "x y blur spread color" in px with a hex or rgb color, or "none". */
export function cleanShadow(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 120) return null;
  const text = value.trim();
  if (text === "none") return "none";
  const match =
    /^(-?\d{1,3}(?:\.\d+)?)\s+(-?\d{1,3}(?:\.\d+)?)\s+(\d{1,3}(?:\.\d+)?)\s+(-?\d{1,3}(?:\.\d+)?)\s+(.+)$/.exec(
      text,
    );
  if (!match) return null;
  const clamp = (n: number, lo: number, hi: number) =>
    Math.min(hi, Math.max(lo, n));
  const x = clamp(Number(match[1]), -40, 40);
  const y = clamp(Number(match[2]), -40, 40);
  const blur = clamp(Number(match[3]), 0, 80);
  const spread = clamp(Number(match[4]), -20, 20);
  const shade = cleanColor(match[5]);
  if (!shade) return null;
  return `${x} ${y} ${blur} ${spread} ${shade}`;
}

/** One value cleaned by its token's kind, or null when it can't be used. */
export function cleanTokenValue(
  def: TokenDef,
  value: unknown,
): TokenValue | null {
  switch (def.kind) {
    case "color":
      return cleanColor(value);
    case "length":
    case "number":
      return cleanNumber(value, def);
    case "font":
      return cleanFont(value);
    case "shadow":
      return cleanShadow(value);
  }
}

/** The token a name in a file stands for, following aliases. */
export function tokenFor(name: string): TokenDef | undefined {
  return TOKENS_BY_NAME.get(TOKEN_ALIASES.get(name) ?? name);
}

/** Cleans a token map; unknown names and bad values are dropped. */
export function cleanTokens(input: unknown): {
  tokens: Record<string, TokenValue>;
  dropped: string[];
} {
  const tokens: Record<string, TokenValue> = {};
  const dropped: string[] = [];
  if (!input || typeof input !== "object" || Array.isArray(input))
    return { tokens, dropped };
  for (const [name, value] of Object.entries(input)) {
    const def = tokenFor(name);
    const clean = def ? cleanTokenValue(def, value) : null;
    if (!def || clean === null) {
      dropped.push(name.slice(0, 64));
      continue;
    }
    tokens[def.name] = clean;
  }
  return { tokens, dropped };
}

/** Reads a theme file from text or a parsed object. Never throws. */
export function parseThemeFile(input: unknown): ThemeParseResult {
  let data = input;
  if (typeof input === "string") {
    if (byteLength(input) > THEME_FILE_MAX_BYTES)
      return { ok: false, error: "too-big" };
    try {
      data = JSON.parse(input);
    } catch {
      return { ok: false, error: "not-json" };
    }
  } else {
    let text: string;
    try {
      text = JSON.stringify(input) ?? "";
    } catch {
      return { ok: false, error: "not-object" };
    }
    if (byteLength(text) > THEME_FILE_MAX_BYTES)
      return { ok: false, error: "too-big" };
  }
  if (!data || typeof data !== "object" || Array.isArray(data))
    return { ok: false, error: "not-object" };
  const obj = data as Record<string, unknown>;
  if (typeof obj.format !== "number" || !Number.isInteger(obj.format))
    return { ok: false, error: "bad-format" };
  if (obj.format > THEME_FORMAT) return { ok: false, error: "newer-format" };
  if (obj.format < 1) return { ok: false, error: "bad-format" };

  const { tokens, dropped } = cleanTokens(obj.tokens);
  const theme: ThemeFile = {
    format: THEME_FORMAT,
    name: plainText(obj.name, NAME_MAX) || "Untitled",
    base: obj.base === "light" ? "light" : "dark",
    tokens,
  };
  const author = plainText(obj.author, NAME_MAX);
  if (author) theme.author = author;
  return { ok: true, theme, dropped };
}
