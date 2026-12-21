import {
  Platform,
  StyleSheet,
  Text as RNText,
  type TextProps as RNTextProps,
} from "react-native";
import {
  MONO_FONT,
  MONO_FONT_BOLD,
  MONO_FONT_MEDIUM,
  UI_FONT,
} from "@/constants/fonts";
import { FONT_WEIGHTS } from "@/constants/tokens";
import { textScale, useUiPrefs } from "@/core/ui-prefs";
import { hasTextColor, scaledTextStyle } from "./text-scale";

/** Normal and strong are the two weights. The others are their old names. */
export type TextWeight = "normal" | "strong" | "regular" | "medium" | "bold";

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

// Android 15 breaks lines by the ink of the letters, React Native measures by
// their advance, so a label could lose its last word. A bit of room avoids it.
const SLACK = Platform.select({ android: { paddingRight: 1 } });
const PADDED = /(^|\s)-?p[xrse]?-/;

/**
 * System text size is capped here, since the app's own text size setting
 * scales on top of it and rows would stop fitting the screen.
 */
export const MAX_FONT_SCALE = 2;

const strong = (weight: TextWeight) => weight === "strong" || weight === "bold";

/** The system font, or JetBrains Mono for className font-mono. */
export function fontStyle(mono: boolean, weight: TextWeight = "normal") {
  if (!mono)
    return {
      fontFamily: UI_FONT,
      fontWeight: strong(weight) ? FONT_WEIGHTS.strong : FONT_WEIGHTS.normal,
    };
  // Custom fonts have a family per weight, RN can't make one bold.
  if (strong(weight)) return { fontFamily: MONO_FONT_BOLD };
  return { fontFamily: weight === "medium" ? MONO_FONT_MEDIUM : MONO_FONT };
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
        PADDED.test(className ?? "") ? null : SLACK,
        scaled,
        style,
      ]}
      {...props}
    />
  );
}
