import { useState } from "react";
import { View, type ViewProps } from "react-native";
import { type IconComponent } from "@/ui/icons";
import type { ComponentType } from "react";
import { useThemeColor } from "@/contexts/ThemeContext";
import { LINE_WIDTH, SPACE } from "@/constants/tokens";
import { LoadingState } from "./EmptyState";
import { Text } from "./Text";

/** The rounded box on the frame color that cards and lists share. */
export const CARD_BOX =
  "overflow-hidden rounded-card border border-line bg-frame";

/**
 * Rows draw the line under them. This hides the last one behind the edge of
 * the box, so a list of any length ends in one line.
 */
export function Rows({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <View className={className} style={{ marginBottom: -LINE_WIDTH }}>
      {children}
    </View>
  );
}

/**
 * A rounded box. With a title it has one header row: icon and title once,
 * actions at the right. Without a title it is only the box.
 */
export function Card({
  title,
  icon: Icon,
  actions,
  footer,
  loading,
  bodyClassName = "gap-3 p-3",
  className,
  children,
  ...props
}: ViewProps & {
  title?: string;
  icon?: IconComponent | ComponentType<{ size?: number; color?: string }>;
  actions?: React.ReactNode;
  /** A row under the body. */
  footer?: React.ReactNode;
  /** Keeps the header and shows the body as loading. */
  loading?: boolean;
  /** Padding of the body under a header. */
  bodyClassName?: string;
  className?: string;
}) {
  const color = useThemeColor();
  if (!title)
    return (
      <View className={`${CARD_BOX} ${className ?? ""}`} {...props}>
        {children}
      </View>
    );
  return (
    <View className={`${CARD_BOX} ${className ?? ""}`} {...props}>
      <View className="min-h-touch flex-row items-center gap-2 border-b border-line pl-3 pr-1">
        {Icon ? <Icon color={color("fg-dim")} /> : null}
        <Text
          weight="strong"
          accessibilityRole="header"
          numberOfLines={1}
          className="min-w-0 flex-1 text-normal"
        >
          {title}
        </Text>
        {actions ? (
          <View className="shrink-0 flex-row items-center gap-1">
            {actions}
          </View>
        ) : null}
      </View>
      {loading ? (
        <LoadingState />
      ) : (
        // The footer's line lies on the last row's, so there is only one.
        <View
          className={bodyClassName}
          style={footer ? { marginBottom: -LINE_WIDTH } : undefined}
        >
          {children}
        </View>
      )}
      {footer ? (
        <View className="flex-row items-center gap-2 border-t border-line px-3 py-2">
          {footer}
        </View>
      ) : null}
    </View>
  );
}

/**
 * Cards side by side, as many columns as fit. With `columns` they stack in that
 * many columns in turn instead, so cards of any height leave no holes and one
 * that draws nothing takes no room.
 */
export function CardGrid({
  minWidth = 300,
  columns: stacks,
  first,
  columnGap,
  children,
  className,
  testID,
}: {
  minWidth?: number;
  /** Stack in this many columns. */
  columns?: number;
  /** A set width for the first stack, like up to a fold. */
  first?: number;
  /** Between stacks, like the width of a crease. */
  columnGap?: number;
  children: React.ReactNode;
  className?: string;
  testID?: string;
}) {
  const [width, setWidth] = useState(0);
  const gap = SPACE[3];
  const columns = Math.max(1, Math.floor((width + gap) / (minWidth + gap)));
  const items = (Array.isArray(children) ? children.flat() : [children]).filter(
    (child) => child != null && child !== false,
  );
  if (stacks) {
    return (
      <View
        testID={testID}
        className={`flex-row ${className ?? ""}`}
        style={{ gap: columnGap ?? gap }}
      >
        {Array.from({ length: stacks }, (_, column) => (
          <View
            key={column}
            testID={testID ? `${testID}-${column}` : undefined}
            className="min-w-0 gap-3"
            style={
              column === 0 && stacks > 1 && first
                ? { width: first }
                : { flex: 1 }
            }
          >
            {items.filter((_, i) => i % stacks === column)}
          </View>
        ))}
      </View>
    );
  }
  return (
    <View
      testID={testID}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      className={`flex-row flex-wrap gap-3 ${className ?? ""}`}
    >
      {items.map((child, i) => (
        <View
          key={i}
          style={{
            width:
              columns === 1
                ? "100%"
                : Math.floor((width - gap * (columns - 1)) / columns),
          }}
        >
          {child}
        </View>
      ))}
    </View>
  );
}

/** A quiet name above a control or a group. */
export function Label({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Text className={`text-normal text-fg-dim ${className ?? ""}`}>
      {children}
    </Text>
  );
}
