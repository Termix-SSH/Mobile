import { View } from "react-native";
import { MARK_WIDTH } from "@/constants/tokens";

/** The colors of a theme, as the small window in its picker shows them. */
export interface PreviewColors {
  background: string;
  panel: string;
  text: string;
  accent: string;
}

/** A small window in a theme's own colors. Two halves for "follow the phone". */
export function ThemePreview({ themes }: { themes: PreviewColors[] }) {
  return (
    <View className="h-4 w-6 flex-row overflow-hidden rounded-control border border-line">
      {themes.map((colors, i) => (
        <View
          key={i}
          style={{ backgroundColor: colors.background }}
          className="flex-1 flex-row items-end"
        >
          <View
            style={{ backgroundColor: colors.panel }}
            className="h-full w-1"
          />
          <View className="flex-1 gap-1 p-1">
            <View
              style={{ backgroundColor: colors.accent, height: MARK_WIDTH }}
            />
            <View
              style={{ backgroundColor: colors.text, height: MARK_WIDTH }}
            />
          </View>
        </View>
      ))}
    </View>
  );
}
