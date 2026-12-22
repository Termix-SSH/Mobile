import { Pressable, View, type PressableProps } from "react-native";
import { Text } from "./Text";

/**
 * One thing to press in a grid inside a card: a picture with its name under it,
 * or a name with a quiet line. It has no box of its own.
 */
export function Tile({
  label,
  note,
  icon,
  lead,
  lines = 1,
  start,
  hideLabel,
  accessibilityLabel,
  ...props
}: Omit<PressableProps, "children" | "style"> & {
  label: string;
  note?: string;
  /** Drawn above the name. */
  icon?: React.ReactNode;
  /** Drawn before the name, like a state dot. */
  lead?: React.ReactNode;
  lines?: number;
  /** Lined up at the left instead of centered. */
  start?: boolean;
  /** Only the picture, the name is still read out. */
  hideLabel?: boolean;
}) {
  const align = start ? "" : "text-center";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      {...props}
      className={`min-h-touch justify-center gap-1 rounded-control px-1 py-2 hover:bg-hover active:bg-hover ${start ? "items-start" : "items-center"}`}
    >
      {icon}
      {hideLabel ? null : (
        <View className="max-w-full flex-row items-center gap-2">
          {lead}
          <Text numberOfLines={lines} className={`shrink text-small ${align}`}>
            {label}
          </Text>
        </View>
      )}
      {note ? (
        <Text numberOfLines={1} className={`text-small text-fg-dim ${align}`}>
          {note}
        </Text>
      ) : null}
    </Pressable>
  );
}
