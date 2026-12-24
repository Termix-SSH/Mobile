import { useCallback, useEffect, useRef, useState } from "react";
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CheckIcon, KebabHorizontalIcon, type IconComponent } from "@/ui/icons";
import { useWindowInfo } from "@/utils/window-class";
import { areaAt } from "@/utils/fold";
import { useThemeColor } from "@/contexts/ThemeContext";
import { LINE_WIDTH, SIZES, SPACE } from "@/constants/tokens";
import { t } from "@/i18n";
import { IconButton } from "./Button";
import { FLOAT, useFloatShadow } from "./float";
import { Text } from "./Text";

export type MenuItem = {
  id: string;
  label: string;
  onPress: () => void;
  icon?: IconComponent;
  /** Keyboard keys, dim at the right. */
  shortcut?: string;
  destructive?: boolean;
  disabled?: boolean;
  /** Marked as the current choice. */
  checked?: boolean;
  /** Opens a system screen, like the file picker or the share sheet. */
  system?: boolean;
  /** Starts a new group, with a line above it. */
  separated?: boolean;
};

export const MENU_WIDTH = SIZES.menu + SPACE[6];
const MARGIN = SPACE[2];

type PointerLike = {
  button?: number;
  buttons?: number;
  pointerType?: string;
  pageX?: number;
  pageY?: number;
  clientX?: number;
  clientY?: number;
};

/** A right click, or a trackpad two finger tap. Touch never counts. */
export function isSecondaryClick(e: PointerLike): boolean {
  if (e.pointerType === "touch") return false;
  return e.button === 2 || (e.buttons !== undefined && (e.buttons & 2) !== 0);
}

/**
 * Keeps the menu inside an area, flipping up or left near an edge. The area is
 * the window, or one side of a bent fold so the menu never lies on the crease.
 */
export function menuPosition(
  at: { x: number; y: number },
  size: { width: number; height: number },
  area: { x?: number; y?: number; width: number; height: number },
): { left: number; top: number } {
  const x0 = area.x ?? 0;
  const y0 = area.y ?? 0;
  const left =
    at.x + size.width + MARGIN > x0 + area.width
      ? Math.max(x0 + MARGIN, at.x - size.width)
      : Math.max(x0, at.x);
  const top =
    at.y + size.height + MARGIN > y0 + area.height
      ? Math.max(y0 + MARGIN, at.y - size.height)
      : Math.max(y0, at.y);
  return { left, top };
}

/** An area without what the status bar and the home indicator cover. */
export function clearOfBars(
  area: { x: number; y: number; width: number; height: number },
  windowHeight: number,
  insets: { top: number; bottom: number },
): { x: number; y: number; width: number; height: number } {
  const top = Math.max(area.y, insets.top);
  const end = Math.min(area.y + area.height, windowHeight - insets.bottom);
  return { ...area, y: top, height: Math.max(0, end - top) };
}

export function menuHeight(count: number, separators = 0): number {
  return (
    count * SIZES.touch +
    separators * (2 * SPACE[1] + LINE_WIDTH) +
    2 * (SPACE[1] + LINE_WIDTH)
  );
}

// One menu at a time: opening one closes the one before it.
let closeOpen: (() => void) | null = null;

/**
 * A small menu at the pointer. Spread `triggerProps` on a view, then render
 * `menu` once next to it. Right click opens it.
 */
export function useContextMenu(items: MenuItem[]) {
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  const close = useCallback(() => setAt(null), []);

  const triggerProps = {
    onPointerDown: (e: {
      nativeEvent: PointerLike;
      preventDefault?: () => void;
    }) => {
      const n = e.nativeEvent;
      if (!isSecondaryClick(n)) return;
      setAt({ x: n.pageX ?? n.clientX ?? 0, y: n.pageY ?? n.clientY ?? 0 });
    },
  };

  // Only mounted while open, so a long list doesn't hold a Modal per row.
  const menu =
    items.length > 0 && at ? (
      <ContextMenu at={at} items={items} onClose={close} />
    ) : null;
  return { triggerProps, menu };
}

/** What a menu looks like: the float, its rows and the icon column. */
export function MenuPanel({
  items,
  onPick,
}: {
  items: MenuItem[];
  onPick: (item: MenuItem) => void;
}) {
  const color = useThemeColor();
  const shadow = useFloatShadow("menu");
  // Kept for all when one has an icon, so the words line up.
  const hasIcons = items.some((item) => item.icon || item.checked);
  return (
    <View
      accessibilityRole="menu"
      className={`max-h-full rounded-card ${FLOAT}`}
      style={shadow}
    >
      <ScrollView
        style={{ flexGrow: 0 }}
        contentContainerStyle={{ padding: SPACE[1] }}
      >
        {items.map((item, index) => {
          const Icon = item.icon ?? (item.checked ? CheckIcon : null);
          const ink = item.disabled
            ? "fg-dim"
            : item.destructive
              ? "error"
              : "fg";
          return (
            <View key={item.id}>
              {item.separated && index > 0 ? (
                <View className="my-1 border-t border-line" />
              ) : null}
              <Pressable
                accessibilityRole="menuitem"
                accessibilityLabel={item.label}
                accessibilityState={{
                  disabled: !!item.disabled,
                  checked: item.checked,
                }}
                disabled={item.disabled}
                onPress={() => onPick(item)}
                className="h-touch flex-row items-center gap-2 rounded-control px-2 hover:bg-hover active:bg-hover"
              >
                {hasIcons ? (
                  <View className="w-4 shrink-0 items-center">
                    {Icon ? (
                      <Icon color={color(ink === "fg" ? "fg-dim" : ink)} />
                    ) : null}
                  </View>
                ) : null}
                <Text
                  className="min-w-0 flex-1 text-normal"
                  style={{ color: color(ink) }}
                  numberOfLines={1}
                >
                  {item.label}
                </Text>
                {item.shortcut ? (
                  <Text className="shrink-0 text-small text-fg-dim">
                    {item.shortcut}
                  </Text>
                ) : null}
              </Pressable>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

export function ContextMenu({
  at,
  items,
  onClose,
}: {
  at: { x: number; y: number } | null;
  items: MenuItem[];
  onClose: () => void;
}) {
  const win = useWindowInfo();
  const insets = useSafeAreaInsets();
  const open = at !== null;
  // iOS drops a system screen opened while the menu's modal is still up, so
  // such an item runs once the modal is gone.
  const [waiting, setWaiting] = useState<MenuItem | null>(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);
  useEffect(() => {
    if (!open) return;
    const close = () => closeRef.current();
    closeOpen?.();
    closeOpen = close;
    return () => {
      if (closeOpen === close) closeOpen = null;
    };
  }, [open]);

  const area = clearOfBars(
    areaAt(win.fold, at ?? { x: 0, y: 0 }, win.width, win.height),
    win.height,
    insets,
  );
  const height = Math.min(
    menuHeight(
      items.length,
      items.filter((i, n) => i.separated && n > 0).length,
    ),
    area.height - 2 * MARGIN,
  );
  const pos = menuPosition(
    at ?? { x: 0, y: 0 },
    { width: MENU_WIDTH, height },
    area,
  );

  return (
    <Modal
      visible={open && !waiting}
      onDismiss={() => {
        if (!waiting) return;
        setWaiting(null);
        onClose();
        waiting.onPress();
      }}
      transparent
      animationType="none"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={{ flex: 1 }}>
        {/* Beside the menu, not around it: iOS reads a pressable and all it
            holds as one element, and the items can't be reached. */}
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityLabel={t("ui.contextMenu.closeMenu")}
        />
        <View
          style={{
            position: "absolute",
            left: pos.left,
            top: pos.top,
            width: MENU_WIDTH,
            maxHeight: height,
          }}
        >
          <MenuPanel
            items={items}
            onPick={(item) => {
              if (item.system && Platform.OS === "ios") {
                setWaiting(item);
                return;
              }
              onClose();
              item.onPress();
            }}
          />
        </View>
      </View>
    </Modal>
  );
}

/** A button that opens a menu under the finger. */
export function MenuButton({
  items,
  label,
  icon = KebabHorizontalIcon,
  small,
}: {
  items: MenuItem[];
  label: string;
  icon?: IconComponent;
  small?: boolean;
}) {
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  return (
    <>
      <IconButton
        icon={icon}
        label={label}
        small={small}
        disabled={items.length === 0}
        onPress={(e) =>
          setAt({ x: e.nativeEvent.pageX, y: e.nativeEvent.pageY })
        }
      />
      {at ? (
        <ContextMenu at={at} items={items} onClose={() => setAt(null)} />
      ) : null}
    </>
  );
}
