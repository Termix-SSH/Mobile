import { useContext, useState } from "react";
import {
  Platform,
  Pressable,
  View,
  type AccessibilityActionEvent,
  type PressableProps,
} from "react-native";
import { KebabHorizontalIcon } from "@/ui/icons";
import { t } from "@/i18n";
import { StatusDot, type StatusTone } from "./Badge";
import { IconButton } from "./Button";
import {
  ContextMenu,
  isSecondaryClick,
  useContextMenu,
  type MenuItem,
} from "./ContextMenu";
import { PaddedBox, useRowHeight } from "./row";
import { Text } from "./Text";

/** The state dot of a row. */
export type ListRowTone = "none" | StatusTone;

/**
 * One square row: icon and title, a quiet line under it, what it can do at the
 * right. It draws the line under itself, so put rows in a List, which clips
 * them and hides the last line.
 */
export function ListRow({
  title,
  icon,
  badges,
  meta,
  tone = "none",
  color,
  selected,
  dimmed,
  destructive,
  leading,
  trailing,
  end,
  actions,
  menu,
  onMenu,
  menuLabel = t("ui.listRow.moreActions"),
  onPress,
  onLongPress,
  className,
  children,
  accessibilityLabel,
  accessibilityHint,
  accessibilityState,
  ...rest
}: {
  title: React.ReactNode;
  icon?: React.ReactNode;
  badges?: React.ReactNode;
  meta?: React.ReactNode;
  tone?: ListRowTone;
  /** A color of its own for the dot, like a folder's. */
  color?: string;
  selected?: boolean;
  dimmed?: boolean;
  /** Red title, for delete rows in menus. */
  destructive?: boolean;
  leading?: React.ReactNode;
  trailing?: React.ReactNode;
  /** One button at the very right, for a row with a single thing to do. */
  end?: React.ReactNode;
  /** Always shown on touch screens, there is no hover. */
  actions?: React.ReactNode;
  /** The row's menu, behind a button at the right, a long press and a right click. */
  menu?: MenuItem[];
  /**
   * In place of `menu` for long lists: the same three ways in, with one menu
   * the list holds itself.
   */
  onMenu?: (at: { x: number; y: number }) => void;
  menuLabel?: string;
  onPress?: () => void;
  onLongPress?: () => void;
  className?: string;
  children?: React.ReactNode;
} & Omit<PressableProps, "children" | "onPress" | "onLongPress">) {
  const height = useRowHeight();
  const bleed = useContext(PaddedBox) ? "-mx-3" : "";
  const [menuAt, setMenuAt] = useState<{ x: number; y: number } | null>(null);
  const rightClick = useContextMenu(menu ?? []);
  const hasMenu = !!menu?.length || !!onMenu;
  const openMenu = onMenu ?? setMenuAt;
  const press = !!onPress || !!onLongPress || hasMenu;
  const more = onLongPress ?? (hasMenu ? () => openMenu({ x: 0, y: 0 }) : null);
  const ink = destructive
    ? "text-error"
    : selected
      ? "text-selected-fg"
      : dimmed
        ? "text-fg-dim"
        : "text-fg";
  // iOS reads a row as one element and hides every button in it. A row with
  // more in it than text gives its name and tap to the text instead.
  const split =
    press && !!(leading || trailing || end || actions || children || hasMenu);
  const spoken = {
    accessibilityLabel,
    accessibilityHint,
    accessibilityRole: press ? ("button" as const) : undefined,
    accessibilityState: { selected: !!selected, ...accessibilityState },
    // A screen reader has no long press, so it gets a named action.
    accessibilityActions: [
      ...(split && onPress && Platform.OS === "android"
        ? [{ name: "activate" }]
        : []),
      ...(more
        ? [{ name: "longpress", label: t("ui.listRow.moreActions") }]
        : []),
    ],
    onAccessibilityAction: (e: AccessibilityActionEvent) => {
      if (e.nativeEvent.actionName === "longpress") more?.();
      else if (e.nativeEvent.actionName === "activate") onPress?.();
    },
  };
  return (
    <>
      <Pressable
        {...rest}
        {...(split ? { accessible: false } : spoken)}
        {...(onMenu
          ? {
              onPointerDown: (e) => {
                const n = e.nativeEvent;
                if (isSecondaryClick(n)) onMenu({ x: n.pageX, y: n.pageY });
              },
            }
          : hasMenu
            ? rightClick.triggerProps
            : null)}
        onPress={onPress}
        onLongPress={
          onLongPress ??
          (hasMenu
            ? (e) =>
                openMenu({ x: e.nativeEvent.pageX, y: e.nativeEvent.pageY })
            : undefined)
        }
        disabled={!press}
        className={`${height} flex-row items-center gap-2 border-b border-line pl-3 pr-1 ${selected ? "bg-selected" : press ? "hover:bg-hover active:bg-hover" : ""} ${bleed} ${className ?? ""}`}
      >
        {leading ? <View className="shrink-0">{leading}</View> : null}
        {tone !== "none" || color ? (
          <StatusDot tone={tone === "none" ? "off" : tone} color={color} />
        ) : null}
        <View className="min-w-0 flex-1 justify-center py-2">
          <View
            {...(split
              ? { accessible: true, onAccessibilityTap: onPress, ...spoken }
              : null)}
          >
            <View className="min-w-0 flex-row items-center gap-2">
              {icon ? <View className="shrink-0">{icon}</View> : null}
              {typeof title === "string" ? (
                <Text numberOfLines={1} className={`shrink text-normal ${ink}`}>
                  {title}
                </Text>
              ) : (
                title
              )}
              {badges}
            </View>
            {typeof meta === "string" ? (
              <Text
                numberOfLines={1}
                className={`text-small ${selected ? "text-selected-fg" : "text-fg-dim"}`}
              >
                {meta}
              </Text>
            ) : (
              (meta ?? null)
            )}
          </View>
          {children}
          {actions ? (
            <View className="mt-1 flex-row flex-wrap items-center gap-1">
              {actions}
            </View>
          ) : null}
        </View>
        {trailing ? (
          <View className="shrink-0 justify-center pr-2">{trailing}</View>
        ) : null}
        {end}
        {hasMenu ? (
          <IconButton
            icon={KebabHorizontalIcon}
            label={menuLabel}
            onPress={(e) =>
              openMenu({ x: e.nativeEvent.pageX, y: e.nativeEvent.pageY })
            }
          />
        ) : null}
      </Pressable>
      {menuAt && menu ? (
        <ContextMenu at={menuAt} items={menu} onClose={() => setMenuAt(null)} />
      ) : null}
      {rightClick.menu}
    </>
  );
}
