import type { Ref } from "react";
import { StyleSheet, View, type ViewProps } from "react-native";
import { FLOAT, useFloatShadow } from "./float";

/**
 * An area in a color of its own, like a terminal in its scheme's. Without one
 * it is the content color.
 */
export function Surface({
  color,
  className,
  style,
  ...props
}: ViewProps & { color?: string; className?: string; ref?: Ref<View> }) {
  return (
    <View
      {...props}
      className={`${color ? "" : "bg-content"} ${className ?? ""}`}
      style={color ? [{ backgroundColor: color }, style] : style}
    />
  );
}

/** Covers the view it is in while that connects or has nothing to show. */
export function Cover({
  color,
  children,
  className,
  ...props
}: ViewProps & { color?: string; className?: string }) {
  return (
    <Surface
      {...props}
      color={color}
      style={[StyleSheet.absoluteFill, props.style]}
      className={`items-center justify-center gap-3 p-6 ${className ?? ""}`}
    >
      {children}
    </Surface>
  );
}

/** A few buttons floating over the work, like Copy over a selection. */
export function FloatBox({
  children,
  className,
  style,
  ...props
}: ViewProps & { className?: string }) {
  const shadow = useFloatShadow("menu");
  return (
    <View
      {...props}
      className={`flex-row items-center rounded-control ${FLOAT} ${className ?? ""}`}
      style={[shadow, style]}
    >
      {children}
    </View>
  );
}
