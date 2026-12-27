import { BUILTIN_THEMES, DEFAULT_ACCENT } from "../../src/constants/theme";

export interface Palette {
  background: string;
  foreground: string;
  muted: string;
  border: string;
  accent: string;
  dark: boolean;
}

type ThemeName = keyof typeof BUILTIN_THEMES;

/** Colors from the app's own theme tokens, so slides match the screenshots. */
export function palette(theme: string, accent = DEFAULT_ACCENT): Palette {
  const id = (theme in BUILTIN_THEMES ? theme : "dark") as ThemeName;
  const { tokens, base } = BUILTIN_THEMES[id];
  return {
    background: String(tokens.content),
    foreground: String(tokens.fg),
    muted: String(tokens["fg-dim"]),
    border: String(tokens.line),
    accent: accent.startsWith("#") ? accent : `#${accent}`,
    dark: base === "dark",
  };
}
