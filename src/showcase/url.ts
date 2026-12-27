import { cleanAccent } from "@/constants/accent";
import { isThemeId, type ThemeId } from "@/constants/theme";

export interface ShowcaseLaunch {
  scenario: string;
  theme: ThemeId;
  /** Null keeps the theme's own. */
  accent: string | null;
  /** Run the timed tour for a recording instead of holding still. */
  video: boolean;
}

/**
 * Reads `termix-mobile://showcase/<scenario>?theme=dark&accent=f59145&video=1`.
 * Null when the URL is not a showcase link.
 */
export function parseShowcaseUrl(
  url: string | null | undefined,
): ShowcaseLaunch | null {
  if (!url) return null;
  const m =
    /^[a-z][a-z0-9+.-]*:\/\/showcase\/([a-z0-9-]+)\/?(?:\?(.*))?$/i.exec(url);
  if (!m) return null;
  const params = new Map<string, string>();
  for (const pair of (m[2] ?? "").split("&")) {
    if (!pair) continue;
    const [k, v = ""] = pair.split("=");
    params.set(decodeURIComponent(k), decodeURIComponent(v));
  }
  const theme = params.get("theme");
  const accent = (params.get("accent") ?? "").replace(/^#/, "");
  return {
    scenario: m[1].toLowerCase(),
    theme: isThemeId(theme) ? theme : "dark",
    accent: cleanAccent(`#${accent}`),
    video: params.get("video") === "1",
  };
}
