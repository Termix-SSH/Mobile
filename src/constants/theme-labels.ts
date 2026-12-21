import { t } from "@/i18n";
import type { ThemeId } from "./theme";

/** Kept out of theme.ts, which store/render also loads without the app. */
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
