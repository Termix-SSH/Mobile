import { useState } from "react";
import {
  Pressable,
  type PressableProps,
  type ViewStyle,
  StyleProp,
} from "react-native";

/**
 * A pressable that dims while held, at once. React Native's TouchableOpacity
 * fades, and nothing here does.
 */
export function Touchable({
  activeOpacity = 0.2,
  style,
  onPressIn,
  onPressOut,
  ...props
}: Omit<PressableProps, "style"> & {
  activeOpacity?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const [held, setHeld] = useState(false);
  return (
    <Pressable
      {...props}
      style={held ? [style, { opacity: activeOpacity }] : style}
      onPressIn={(e) => {
        setHeld(true);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        setHeld(false);
        onPressOut?.(e);
      }}
    />
  );
}
