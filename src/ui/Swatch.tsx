import { Pressable, View } from "react-native";
import { CheckIcon, CircleSlashIcon } from "@/ui/icons";
import { markOn } from "@/constants/accent";
import { useThemeColor } from "@/contexts/ThemeContext";
import { Text } from "./Text";

/**
 * One square of a picker: a color, an icon or a word, with a line around the
 * one that is picked.
 */
export function Swatch({
  label,
  selected,
  onPress,
  color: fill,
  children,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  /** A color to show. Without one or `children` it reads as no color. */
  color?: string;
  children?: React.ReactNode;
}) {
  const color = useThemeColor();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      className={`h-touch w-touch items-center justify-center rounded-control border active:bg-hover ${selected ? "border-accent bg-selected" : "border-line"}`}
    >
      {fill ? (
        <View
          style={{ backgroundColor: fill }}
          className="h-control w-control items-center justify-center rounded-control"
        >
          {selected ? <CheckIcon color={markOn(fill)} /> : null}
        </View>
      ) : typeof children === "string" ? (
        <Text className="text-small text-fg-dim">{children}</Text>
      ) : (
        (children ?? <CircleSlashIcon color={color("fg-dim")} />)
      )}
    </Pressable>
  );
}
