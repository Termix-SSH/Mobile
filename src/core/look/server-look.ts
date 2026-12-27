import { cleanAccent } from "@/constants/accent";
import { DEFAULT_THEME, isThemeId, type ThemeId } from "@/constants/theme";
import { parseThemeFile, type ThemeFile } from "@/constants/theme-file";

/** The look a user has on a linked server. */
export interface ServerLook {
  theme: ThemeId;
  /** The accent they picked there, or null for the theme's own. */
  accent: string | null;
  /** The theme file to draw instead of `theme`: their own or an admin's. */
  file?: ThemeFile;
}

const OWN_THEME = "own";

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

const text = (value: unknown): string | null =>
  typeof value === "string" && value ? value : null;

/**
 * Settles what a server says the way core's web app does: the user's own pick,
 * then the older profile field, then the admin's default, then System. A
 * profile kept on one device only has no say here.
 *
 * `prefs` is GET /user-preferences, `look` GET /user-preferences/look. Either
 * can be missing on an older server.
 */
export function readServerLook(prefs: unknown, look: unknown): ServerLook {
  const profile = record(prefs);
  const server = record(look);
  const synced = profile.storageMode !== "local";
  const id =
    (synced ? (text(profile.themeId) ?? text(profile.theme)) : null) ??
    text(server.themeId) ??
    text(record(server.defaults).theme);
  const accent = synced ? cleanAccent(profile.accentColor) : null;
  if (isThemeId(id)) return { theme: id, accent };

  const themes = Array.isArray(server.themes) ? server.themes : [];
  const file =
    id === OWN_THEME
      ? server.own
      : themes.map(record).find((entry) => id && entry.id === id)?.theme;
  const parsed = file ? parseThemeFile(file) : null;
  if (parsed?.ok)
    return { theme: parsed.theme.base, accent, file: parsed.theme };
  const base = record(file).base;
  return {
    theme: base === "dark" || base === "light" ? base : DEFAULT_THEME,
    accent,
  };
}

/** A look read back from storage, checked again. Null when it is unusable. */
export function readCachedLook(saved: unknown): ServerLook | null {
  const { theme, accent, file } = record(saved);
  if (!isThemeId(theme)) return null;
  const out: ServerLook = { theme, accent: cleanAccent(accent) };
  const parsed = file ? parseThemeFile(file) : null;
  if (parsed?.ok) out.file = parsed.theme;
  return out;
}
