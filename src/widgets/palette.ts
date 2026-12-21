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
    background: hex("content"),
    surface: hex("frame"),
    card: hex("frame"),
    raised: hex("hover"),
    border: hex("line"),
    text: hex("fg"),
    textSecondary: hex("fg-dim"),
    textTertiary: hex("fg-dim") + "b3",
  };
}
