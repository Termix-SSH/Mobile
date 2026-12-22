import { Pressable } from "react-native";
import { Text } from "./Text";

/** One of a few options that are all shown, with an optional small picture. */
export function ChoiceChip({
  label,
  selected,
  onPress,
  children,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  children?: React.ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      className={`h-touch flex-row items-center gap-2 rounded-control border px-3 ${selected ? "border-accent bg-selected" : "border-line active:bg-hover"}`}
    >
      {children}
      <Text
        className={`shrink text-normal ${selected ? "text-selected-fg" : "text-fg"}`}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
  );
}
