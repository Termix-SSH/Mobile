import { Pressable, View } from "react-native";
import { FONT_SIZES, SPACE } from "@/constants/tokens";
import type { TerminalThemeColors } from "@/constants/terminal-themes";
import { Text } from "./Text";

/** A terminal color scheme to pick: a few of its colors and its name. */
export function TerminalThemeTile({
  colors,
  label,
  caption = label,
  selected,
  onPress,
}: {
  colors: TerminalThemeColors;
  label: string;
  /** Shorter text for the tile itself. */
  caption?: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      // Three or more to a line, as wide as there is room for.
      style={{ flexBasis: SPACE[6] * 4, flexGrow: 1 }}
      className={`overflow-hidden rounded-control border ${selected ? "border-accent" : "border-line"}`}
    >
      <View
        style={{ backgroundColor: colors.background }}
        className="gap-1 p-2"
      >
        <View className="flex-row gap-1">
          {[
            colors.red,
            colors.green,
            colors.yellow,
            colors.blue,
            colors.magenta,
          ].map((dot, i) => (
            <View
              key={i}
              style={{ backgroundColor: dot }}
              className="h-2 w-2 rounded-pill"
            />
          ))}
        </View>
        <Text
          numberOfLines={1}
          style={{ color: colors.foreground, fontSize: FONT_SIZES.small }}
        >
          {caption}
        </Text>
      </View>
    </Pressable>
  );
}

/** A small square of one color, empty while the color is not set. */
export function ColorSquare({ color }: { color?: string }) {
  return (
    <View
      className="h-4 w-4 rounded-control border border-line"
      style={color ? { backgroundColor: color } : undefined}
    />
  );
}
