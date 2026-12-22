import { Dimensions } from "react-native";
import type { TerminalThemeColors } from "@/constants/terminal-themes";
import type { TerminalConfig } from "@/types";
import { bootScript } from "./boot";
import { pageHead } from "./head";
import { outputScript } from "./output";
import { selectionScript } from "./selection";
import { setupScript } from "./setup";
import { viewportScript } from "./viewport";

// The xterm fonts for the family names the native view uses.
const XTERM_FONTS: Record<string, string> = {
  "CaskaydiaCove NFM":
    '"Caskaydia Cove Nerd Font Mono", "SF Mono", Consolas, "Liberation Mono", monospace',
  "JetBrainsMono NFM":
    '"JetBrains Mono", "SF Mono", Consolas, "Liberation Mono", monospace',
  "FiraCode Nerd Font Mono":
    '"Fira Code", "SF Mono", Consolas, "Liberation Mono", monospace',
  monospace: '"SF Mono", Consolas, "Liberation Mono", monospace',
};

export interface XtermAssets {
  xtermJs: string;
  xtermCss: string;
  fitAddonJs: string;
  nerdFontBase64?: string;
}

/** The page the fallback terminal runs in. */
export function buildXtermPage({
  assets,
  config: terminalConfig,
  colors: themeColors,
  fontFamily: family,
  fontSize,
  accent,
}: {
  assets: XtermAssets;
  config: Partial<TerminalConfig>;
  colors: TerminalThemeColors;
  fontFamily: string;
  fontSize: number;
  accent: string;
}): string {
  const { width, height } = Dimensions.get("window");
  const baseFontSize = fontSize || 16;
  const fontFamily = XTERM_FONTS[family] ?? XTERM_FONTS.monospace;
  const liga = terminalConfig.ligatures === false ? 0 : 1;
  const nerdFontFace = assets.nerdFontBase64
    ? `@font-face {
      font-family: "Caskaydia Cove Nerd Font Mono";
      src: url("data:font/ttf;base64,${assets.nerdFontBase64}") format("truetype");
      font-style: normal;
      font-weight: 400;
      font-display: block;
    }`
    : "";

  return [
    pageHead({ assets, nerdFontFace, themeColors, fontFamily, liga }),
    setupScript({
      width,
      height,
      baseFontSize,
      terminalConfig,
      fontFamily,
      themeColors,
    }),
    outputScript(),
    selectionScript({ terminalConfig, accent }),
    viewportScript(baseFontSize),
    bootScript(),
  ].join("");
}
