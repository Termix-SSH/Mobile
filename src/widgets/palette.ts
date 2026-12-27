import { BUILTIN_THEMES, tripletToHex, type AppTheme } from "@/constants/theme";
import type { WidgetPalette } from "./types";

/**
 * The colors a widget draws with, taken from the app theme. Android draws the
 * background from a drawable per built in theme, so a theme file from a server
 * shows as its base.
 */
export function widgetPalette(theme: AppTheme): WidgetPalette {
  const shown = theme.id === "file" ? BUILTIN_THEMES[theme.base] : theme;
  const hex = (token: string) => tripletToHex(shown.vars[token]);
  return {
    id: shown.id,
    isDark: shown.base === "dark",
    content: hex("content"),
    frame: hex("frame"),
    line: hex("line"),
    fg: hex("fg"),
    dim: hex("fg-dim"),
    ok: hex("ok"),
    warn: hex("warn"),
    error: hex("error"),
    radiusCard: Number(shown.tokens["radius-card"]),
  };
}
