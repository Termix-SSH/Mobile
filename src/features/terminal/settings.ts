import { tripletToHex, type AppTheme } from "@/constants/theme";
import {
  TERMINAL_THEMES,
  type TerminalThemeColors,
} from "@/constants/terminal-themes";
import type { TerminalConfig } from "@/types";
import type {
  TerminalBell,
  TerminalCursor,
  TerminalTheme,
} from "@/modules/termix-terminal";
import { t } from "@/i18n";

/** Fonts bundled with the app, by the family name the native view loads. */
export const TERMINAL_FONTS = [
  { value: "CaskaydiaCove NFM", label: t("terminal.settings.caskaydiaCove") },
  { value: "JetBrainsMono NFM", label: t("terminal.settings.jetbrainsMono") },
  { value: "FiraCode Nerd Font Mono", label: t("terminal.settings.firaCode") },
  { value: "monospace", label: t("terminal.settings.system") },
] as const;

export const DEFAULT_TERMINAL_FONT = TERMINAL_FONTS[0].value;

// Names saved before 2.0 and the names the desktop and web use.
const FONT_ALIASES: Record<string, string> = {
  "Caskaydia Cove Nerd Font Mono": "CaskaydiaCove NFM",
  "Cascadia Code": "CaskaydiaCove NFM",
  "JetBrains Mono": "JetBrainsMono NFM",
  "Fira Code": "FiraCode Nerd Font Mono",
  "SF Mono": "monospace",
  Consolas: "monospace",
  Monaco: "monospace",
  "Source Code Pro": "monospace",
};

export function terminalFont(value?: string | null): string {
  if (!value) return DEFAULT_TERMINAL_FONT;
  if (TERMINAL_FONTS.some((f) => f.value === value)) return value;
  return FONT_ALIASES[value] ?? DEFAULT_TERMINAL_FONT;
}

export const CURSOR_STYLES = [
  { value: "block", label: t("terminal.settings.block") },
  { value: "bar", label: t("terminal.settings.bar") },
  { value: "underline", label: t("terminal.settings.underline") },
] as const;

export const BELL_STYLES = [
  { value: "none", label: t("terminal.settings.off") },
  { value: "sound", label: t("terminal.settings.sound") },
  { value: "visual", label: t("terminal.settings.flash") },
  { value: "both", label: t("terminal.settings.both") },
] as const;

/**
 * Same rules as core's resolveTermixThemeColors: the default follows the app
 * theme's background and text, with the terminal scheme the theme brings.
 */
export function resolveTerminalColors(
  theme: string | undefined,
  appTheme: AppTheme,
  custom?: TerminalThemeColors | null,
): TerminalThemeColors {
  const fallback = TERMINAL_THEMES.termixDark.colors;
  if (theme === "custom") return custom ?? fallback;
  if (theme && theme !== "termix") {
    return TERMINAL_THEMES[theme]?.colors ?? fallback;
  }
  const background = tripletToHex(appTheme.vars.content);
  const foreground = tripletToHex(appTheme.vars.fg);
  return {
    ...(TERMINAL_THEMES[appTheme.terminal]?.colors ?? fallback),
    background,
    foreground,
    cursor: foreground,
    cursorAccent: background,
  };
}

export function paletteOf(c: TerminalThemeColors): string[] {
  return [
    c.black,
    c.red,
    c.green,
    c.yellow,
    c.blue,
    c.magenta,
    c.cyan,
    c.white,
    c.brightBlack,
    c.brightRed,
    c.brightGreen,
    c.brightYellow,
    c.brightBlue,
    c.brightMagenta,
    c.brightCyan,
    c.brightWhite,
  ];
}

export function nativeTheme(c: TerminalThemeColors): TerminalTheme {
  return {
    background: c.background,
    foreground: c.foreground,
    cursor: c.cursor ?? c.foreground,
    cursorAccent: c.cursorAccent ?? c.background,
    selectionBackground: c.selectionBackground ?? c.brightBlack,
    selectionForeground: c.selectionForeground,
    palette: paletteOf(c),
  };
}

export const MIN_FONT_SIZE = 8;
export const MAX_FONT_SIZE = 32;
// Large text in the system settings grows the terminal too, up to this much.
const MAX_FONT_SCALE = 1.6;

export interface TerminalSettings {
  colors: TerminalThemeColors;
  theme: TerminalTheme;
  fontFamily: string;
  /** Base size before large text. */
  fontSize: number;
  /** What the view draws at, with large text. */
  scaledFontSize: number;
  lineHeight: number;
  letterSpacing: number;
  ligatures: boolean;
  cursor: TerminalCursor;
  scrollback: number;
  bell: TerminalBell;
  optionAsMeta: boolean;
  doubleTapTab: boolean;
  linkPolicy: "confirm" | "direct";
}

/** One terminal's look: app defaults, then the user's settings, then the host's. */
export function resolveTerminalSettings(
  user: Partial<TerminalConfig>,
  host: Partial<TerminalConfig> | undefined,
  appTheme: AppTheme,
  fontScale = 1,
): TerminalSettings {
  const merged: Partial<TerminalConfig> = { ...user, ...(host ?? {}) };
  const colors = resolveTerminalColors(
    merged.theme,
    appTheme,
    merged.customThemeColors,
  );
  // Size is the phone's own choice; a host's desktop size rarely fits a phone.
  const fontSize = clamp(user.fontSize ?? 14, MIN_FONT_SIZE, MAX_FONT_SIZE);
  const scale = clamp(fontScale || 1, 1, MAX_FONT_SCALE);
  return {
    colors,
    theme: nativeTheme(colors),
    // A host may pick its own font; the size stays the phone's.
    fontFamily: terminalFont(host?.fontFamily ?? user.fontFamily),
    fontSize,
    scaledFontSize: Math.round(fontSize * scale * 2) / 2,
    lineHeight: clamp(merged.lineHeight ?? 1, 0.8, 2),
    letterSpacing: clamp(merged.letterSpacing ?? 0, 0, 8),
    ligatures: user.ligatures ?? true,
    cursor: {
      style: merged.cursorStyle ?? "block",
      blink: merged.cursorBlink ?? true,
    },
    scrollback: clamp(merged.scrollback ?? 10000, 100, 100000),
    bell: {
      style: merged.bellStyle ?? "none",
      haptics: user.haptics ?? true,
    },
    optionAsMeta: user.optionAsMeta ?? false,
    doubleTapTab: user.doubleTapTab ?? false,
    linkPolicy: merged.linkClickBehavior === "direct" ? "direct" : "confirm",
  };
}

function clamp(value: number, min: number, max: number) {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}
