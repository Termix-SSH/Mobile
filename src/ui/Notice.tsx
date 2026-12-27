import { View } from "react-native";
import { StatusDot, type StatusTone } from "./Badge";
import { Pane } from "./Pane";
import { Spinner } from "./Spinner";
import { Text } from "./Text";
import { useThemeColor } from "@/contexts/ThemeContext";

/** One line about what is going on, over or under the thing it is about. */
export function Notice({
  tone,
  busy,
  edge = "bottom",
  children,
  actions,
  lines = 2,
}: {
  tone?: StatusTone;
  /** A spinner in place of the dot. */
  busy?: boolean;
  edge?: "top" | "bottom";
  children: React.ReactNode;
  /** Small buttons at the right. */
  actions?: React.ReactNode;
  lines?: number;
}) {
  const color = useThemeColor();
  return (
    <Pane
      edge={edge}
      tone="frame"
      className="min-h-tool-row flex-row items-center gap-2 px-3 py-1"
    >
      {busy ? (
        <Spinner size="small" color={color("fg-dim")} />
      ) : tone ? (
        <StatusDot tone={tone} />
      ) : null}
      {typeof children === "string" ? (
        <Text
          accessibilityLiveRegion="polite"
          numberOfLines={lines}
          className={`min-w-0 flex-1 text-small ${tone === "error" ? "text-error" : tone || busy ? "text-fg" : "text-fg-dim"}`}
        >
          {children}
        </Text>
      ) : (
        <View className="min-w-0 flex-1">{children}</View>
      )}
      {actions}
    </Pane>
  );
}
