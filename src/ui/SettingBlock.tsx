import { View } from "react-native";
import { useRowBox } from "./row";
import { Text } from "./Text";

/**
 * A part of a card that is more than one row: a picker with its name above,
 * or a few lines of text. It draws the same line under itself as a row.
 */
export function SettingBlock({
  label,
  hint,
  children,
}: {
  label?: string;
  /** A quiet line under the content. */
  hint?: string;
  children?: React.ReactNode;
}) {
  const box = useRowBox();
  return (
    <View className={`gap-2 ${box}`}>
      {label ? <Text className="text-normal">{label}</Text> : null}
      {children}
      {hint ? <Text className="text-small text-fg-dim">{hint}</Text> : null}
    </View>
  );
}
