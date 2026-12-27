import {
  Platform,
  StyleSheet,
  Text as RNText,
  type TextProps as RNTextProps,
} from "react-native";
import { MONO_FONT, MONO_FONT_BOLD, UI_FONT } from "@/constants/fonts";
import { FONT_WEIGHTS } from "@/constants/tokens";
import { textScale, useUiPrefs } from "@/core/ui-prefs";
import { hasTextColor, scaledTextStyle } from "./text-scale";

export type TextWeight = "normal" | "strong";

export interface ThemedTextProps extends RNTextProps {
  weight?: TextWeight;
  /** Tailwind classes (color, size, etc.). The color defaults to text-fg. */
  className?: string;
}

// Android reserves extra space above/below the glyphs from the font metrics,
// which makes text sit off centre inside fixed-height rows and buttons.
const FONT_PADDING = Platform.select({
  android: { includeFontPadding: false },
});

/**
 * System text size is capped here, since the app's own text size setting
 * scales on top of it and rows would stop fitting the screen.
 */
export const MAX_FONT_SCALE = 2;

/** The system font, or JetBrains Mono for className font-mono. */
export function fontStyle(mono: boolean, weight: TextWeight = "normal") {
  if (!mono)
    return {
      fontFamily: UI_FONT,
      fontWeight: FONT_WEIGHTS[weight],
    };
  // Custom fonts have a family per weight, RN can't make one bold.
  return { fontFamily: weight === "strong" ? MONO_FONT_BOLD : MONO_FONT };
}

export function wantsMono(className?: string): boolean {
  return /(^|\s)font-mono(\s|$)/.test(className ?? "");
}

/**
 * App-wide text in the system font. Terminal text, code, paths and ids ask for
 * className font-mono. Sizes: text-small, normal, medium, large and title.
 */
export function Text({
  weight = "normal",
  className,
  style,
  ...props
}: ThemedTextProps) {
  const { textSize } = useUiPrefs();
  const scaled = scaledTextStyle(className, textScale(textSize));
  // A style that names its own family gets no weight on top.
  const ownFamily = StyleSheet.flatten(style)?.fontFamily;
  return (
    <RNText
      maxFontSizeMultiplier={MAX_FONT_SCALE}
      className={`${hasTextColor(className) ? "" : "text-fg"} ${className ?? ""}`}
      style={[
        ownFamily ? null : fontStyle(wantsMono(className), weight),
        FONT_PADDING,
        scaled,
        style,
      ]}
      {...props}
    />
  );
}
