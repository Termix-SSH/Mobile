import { useState } from "react";
import {
  Pressable,
  ScrollView,
  View,
  type GestureResponderEvent,
} from "react-native";
import { useWindowInfo } from "@/utils/window-class";
import { useThemeColor } from "@/contexts/ThemeContext";
import { hitSlopFor, LINE_WIDTH, SIZES, SPACE } from "@/constants/tokens";
import { XIcon, type IconComponent } from "@/ui/icons";
import { isSecondaryClick } from "./ContextMenu";
import { Pane } from "./Pane";
import { Text } from "./Text";

/** Core's pills are 28 tall for a mouse; a finger gets a little more to see. */
export const PILL_HEIGHT = SIZES.row + SPACE[1];

/** How tall a tool row is with its line, for a view that makes room for one. */
export const TOOL_ROW_HEIGHT = SIZES.touch + LINE_WIDTH;

/**
 * The row of tools above a full view, on the content color with one line under
 * it. It scrolls sideways when the tools don't fit. What must stay in reach
 * goes in `end`.
 */
export function ToolRow({
  edge = "bottom",
  start,
  end,
  children,
  className,
}: {
  edge?: "top" | "bottom";
  start?: React.ReactNode;
  end?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <Pane
      edge={edge}
      accessibilityRole="toolbar"
      className={`min-h-touch flex-row items-center px-1 ${className ?? ""}`}
    >
      {start ? (
        <View className="shrink-0 flex-row items-center">{start}</View>
      ) : null}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="always"
        className="flex-1"
        contentContainerStyle={{ alignItems: "center", flexGrow: 1 }}
      >
        {children}
      </ScrollView>
      {end ? (
        <View className="shrink-0 flex-row items-center">{end}</View>
      ) : null}
    </Pane>
  );
}

/** A short upright line between groups of tools or keys. */
export function ToolDivider() {
  return <View className="mx-1 h-4 border-l border-line" />;
}

/**
 * One open thing in a tool row or the session tabs: a rounded pill, filled and
 * bold when it is the one in front.
 */
export function ToolTab({
  label,
  icon: Icon,
  active = false,
  compact = false,
  mark,
  spoken,
  hint,
  onPress,
  onMenu,
  onClose,
  closeLabel,
}: {
  label: string;
  icon?: IconComponent;
  active?: boolean;
  /** Narrower, for a phone held sideways. */
  compact?: boolean;
  /** After the label, like a state dot. */
  mark?: React.ReactNode;
  /** What a screen reader hears, when that is more than the label. */
  spoken?: string;
  hint?: string;
  onPress: () => void;
  /** A right click. */
  onMenu?: () => void;
  onClose?: () => void;
  closeLabel?: string;
}) {
  const color = useThemeColor();
  const { isWide } = useWindowInfo();
  const [held, setHeld] = useState(false);
  const slop = hitSlopFor(PILL_HEIGHT);
  const ink = active || held ? "fg" : "fg-dim";
  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => setHeld(true)}
      onPressOut={() => setHeld(false)}
      focusable={false}
      hitSlop={{ top: slop, bottom: slop }}
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      accessibilityLabel={spoken ?? label}
      accessibilityHint={hint}
      // iOS can't reach the close button inside the tab.
      accessibilityActions={
        onClose ? [{ name: "close", label: closeLabel }] : undefined
      }
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === "close") onClose?.();
      }}
      onPointerDown={
        onMenu
          ? (e) => {
              if (isSecondaryClick(e.nativeEvent)) onMenu();
            }
          : undefined
      }
      style={{
        height: PILL_HEIGHT,
        maxWidth: compact
          ? SIZES.formLabel
          : isWide
            ? 1.5 * SIZES.menu
            : SIZES.menu,
      }}
      className={`flex-row items-center gap-2 rounded-control pl-3 ${onClose ? "" : "pr-3"} ${active || held ? "bg-hover" : ""}`}
    >
      {Icon ? <Icon color={color(ink)} /> : null}
      <Text
        weight={active ? "strong" : "normal"}
        numberOfLines={1}
        className={`shrink text-normal ${active || held ? "text-fg" : "text-fg-dim"}`}
      >
        {label}
      </Text>
      {mark}
      {onClose ? (
        <Pressable
          onPress={(e: GestureResponderEvent) => {
            e.stopPropagation();
            onClose();
          }}
          focusable={false}
          hitSlop={{ top: slop, bottom: slop }}
          accessibilityRole="button"
          accessibilityLabel={closeLabel}
          style={{ width: SIZES.row, height: PILL_HEIGHT }}
          className="shrink-0 items-center justify-center rounded-control active:bg-group"
        >
          <XIcon size={14} color={color("fg-dim")} />
        </Pressable>
      ) : null}
    </Pressable>
  );
}
