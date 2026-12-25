import { Pressable, View, type PressableProps } from "react-native";
import { CORNERS, SPACE } from "@/constants/tokens";
import { t } from "@/i18n";
import { isSecondaryClick } from "./ContextMenu";
import { useRowHeight } from "./row";
import { Text } from "./Text";

/** Two digits fit on a tab, more reads as 99+. */
const short = (count: number) => (count > 99 ? "99+" : String(count));

export type CountTone = "accent" | "warn" | "error";
const COUNT: Record<CountTone, string> = {
  accent: "bg-accent",
  warn: "bg-warn",
  error: "bg-error",
};

/** A number on the corner of an icon, in the color of its state. */
export function CountBadge({
  count,
  tone = "accent",
}: {
  count: number;
  tone?: CountTone;
}) {
  if (count <= 0) return null;
  return (
    <View
      pointerEvents="none"
      className={`absolute items-center rounded-pill px-1 ${COUNT[tone]}`}
      style={{ top: -SPACE[2], left: SPACE[3], minWidth: SPACE[4] }}
    >
      <Text weight="strong" className="text-small text-content">
        {short(count)}
      </Text>
    </View>
  );
}

/**
 * One line of the sidebar: a page, a folder, a host or an open session. Rows
 * have no lines between them; `group` puts it on the bar color of a folder.
 */
export function NavRow({
  label,
  icon,
  depth = 0,
  selected,
  dimmed,
  group,
  note,
  trailing,
  onPress,
  onMenu,
  ...rest
}: {
  label: string;
  icon?: React.ReactNode;
  /** How deep it sits in the tree. */
  depth?: number;
  selected?: boolean;
  dimmed?: boolean;
  group?: boolean;
  /** Quiet text right after the label, like a folder's count. */
  note?: string;
  /** Buttons at the right. */
  trailing?: React.ReactNode;
  onPress: () => void;
  /** A long press or a right click. */
  onMenu?: () => void;
} & Omit<PressableProps, "children" | "onPress" | "onLongPress" | "style">) {
  const height = useRowHeight();
  const ink = selected
    ? "text-selected-fg"
    : dimmed
      ? "text-fg-dim"
      : "text-fg";
  const back = selected
    ? "bg-selected"
    : `${group ? "bg-group " : ""}hover:bg-hover active:bg-hover`;
  return (
    <View className={`${height} flex-row items-center ${back}`}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ selected: !!selected }}
        accessibilityActions={
          onMenu
            ? [{ name: "longpress", label: t("ui.listRow.moreActions") }]
            : undefined
        }
        onAccessibilityAction={(e) => {
          if (e.nativeEvent.actionName === "longpress") onMenu?.();
        }}
        {...rest}
        onPress={onPress}
        onLongPress={onMenu}
        onPointerDown={(e) => {
          if (onMenu && isSecondaryClick(e.nativeEvent)) onMenu();
        }}
        className={`${height} min-w-0 flex-1 flex-row items-center gap-2 pr-1`}
        style={{ paddingLeft: SPACE[3] + depth * SPACE[3] }}
      >
        {icon ? (
          <View className="min-w-4 shrink-0 items-center">{icon}</View>
        ) : null}
        <Text
          numberOfLines={1}
          weight={group ? "strong" : "normal"}
          className={`shrink text-normal ${ink}`}
        >
          {label}
        </Text>
        {note ? (
          <Text
            className={`shrink-0 text-small ${selected ? ink : "text-fg-dim"}`}
          >
            {note}
          </Text>
        ) : null}
      </Pressable>
      {trailing}
    </View>
  );
}

/** One tab of the bottom bar or the rail: an icon with its name under it. */
export function TabButton({
  label,
  icon,
  selected,
  count = 0,
  tone,
  spoken,
  edge,
  minHeight,
  grow,
  testID,
  onPress,
}: {
  label: string;
  icon: React.ReactNode;
  selected: boolean;
  count?: number;
  tone?: CountTone;
  /** What a screen reader hears, when that is more than the label. */
  spoken?: string;
  /** The side its mark sits on while it is the current one. */
  edge: "top" | "left" | "right";
  minHeight: number;
  /** Shares the room with the other tabs. */
  grow?: boolean;
  testID?: string;
  onPress: () => void;
}) {
  const mark = {
    top: "left-3 right-3 top-0",
    left: "bottom-2 left-0 top-2",
    right: "bottom-2 right-0 top-2",
  }[edge];
  const thick = CORNERS.control / 2;
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      accessibilityLabel={spoken ?? label}
      className={`items-center justify-center gap-1 active:bg-hover ${grow ? "flex-1" : ""}`}
      style={{ minHeight }}
    >
      {selected ? (
        <View
          pointerEvents="none"
          className={`absolute bg-accent ${mark}`}
          style={edge === "top" ? { height: thick } : { width: thick }}
        />
      ) : null}
      <View>
        {icon}
        <CountBadge count={count} tone={tone} />
      </View>
      <Text
        numberOfLines={1}
        className={`text-small ${selected ? "text-link" : "text-fg-dim"}`}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/** A short text in the status bar that opens what it is about. */
export function StatusItem({
  label,
  spoken,
  children,
  onPress,
  ...rest
}: {
  label: string;
  spoken?: string;
  /** Drawn before the text, like a dot. */
  children?: React.ReactNode;
  onPress: PressableProps["onPress"];
} & Omit<PressableProps, "children" | "onPress" | "style">) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spoken ?? label}
      hitSlop={{ top: SPACE[3], bottom: SPACE[2] }}
      {...rest}
      onPress={onPress}
      className="h-full min-w-0 shrink flex-row items-center gap-2 px-2 hover:bg-hover active:bg-hover"
    >
      {children}
      <Text numberOfLines={1} className="shrink text-small text-fg-dim">
        {label}
      </Text>
    </Pressable>
  );
}
