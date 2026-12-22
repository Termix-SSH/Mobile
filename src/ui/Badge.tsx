import { View } from "react-native";
import { Text } from "./Text";

/** The states. The last five are old names. */
export type BadgeVariant =
  | "neutral"
  | "accent"
  | "ok"
  | "warn"
  | "error"
  | "muted"
  | "destructive"
  | "success"
  | "warning";

const TEXT: Record<BadgeVariant, string> = {
  neutral: "text-fg-dim",
  accent: "text-link",
  ok: "text-ok",
  warn: "text-warn",
  error: "text-error",
  muted: "text-fg-dim",
  success: "text-ok",
  warning: "text-warn",
  destructive: "text-error",
};

/** A small pill. The state shows in the text color, never as a filled box. */
export function Badge({
  children,
  variant = "neutral",
  className,
}: {
  children: React.ReactNode;
  variant?: BadgeVariant;
  className?: string;
}) {
  return (
    <View
      className={`shrink-0 self-start rounded-pill border border-line bg-content px-2 ${className ?? ""}`}
    >
      <Text numberOfLines={1} className={`text-small ${TEXT[variant]}`}>
        {children}
      </Text>
    </View>
  );
}

export type StatusTone = "ok" | "warn" | "error" | "accent" | "off";

const DOT: Record<StatusTone, string> = {
  ok: "bg-ok",
  warn: "bg-warn",
  error: "bg-error",
  accent: "bg-accent",
  off: "bg-fg-dim",
};

/** A dot in the color of a state. Name it when no text says the same. */
export function StatusDot({
  tone,
  color,
  label,
  testID,
}: {
  tone: StatusTone;
  /** A color of its own, like a folder's. */
  color?: string;
  label?: string;
  testID?: string;
}) {
  return (
    <View
      testID={testID}
      accessible={!!label}
      accessibilityLabel={label}
      className={`h-2 w-2 shrink-0 rounded-pill ${color ? "" : DOT[tone]}`}
      style={color ? { backgroundColor: color } : undefined}
    />
  );
}
