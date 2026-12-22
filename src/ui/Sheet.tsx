import { Children, Fragment, isValidElement, useEffect, useState } from "react";
import {
  BackHandler,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type KeyboardMetrics,
} from "react-native";
import { useWindowInfo } from "@/utils/window-class";
import { keyboardOver, panelArea } from "@/utils/fold";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CheckIcon, XIcon } from "@/ui/icons";
import { IconButton } from "./Button";
import { Rows } from "./Card";
import { useFloatShadow } from "./float";
import { PaddedBox, useRowHeight } from "./row";
import { RowText } from "./SettingRow";
import { Text } from "./Text";
import { useThemeColor } from "@/contexts/ThemeContext";
import { visibleKeyboardHeight } from "@/contexts/KeyboardContext";
import { LINE_WIDTH } from "@/constants/tokens";
import { t } from "@/i18n";

/** Sheets stop growing wider than this, so a sideways phone or tablet keeps them readable. */
const SHEET_MAX_WIDTH = 640;

/**
 * Keyboard height while the sheet is open. The sheet pads its own bottom by
 * it, so its background runs behind the keyboard down to the screen edge
 * (the iOS keyboard has rounded corners, and lifting the whole sheet showed
 * the screen behind them). Android edge to edge dialogs don't resize either.
 */
export function useKeyboardHeight(active: boolean): number {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    if (!active) return;
    const ios = Platform.OS === "ios";
    const cover = (frame: KeyboardMetrics) =>
      ios ? visibleKeyboardHeight(frame) : frame.height;
    const metrics = Keyboard.isVisible() ? Keyboard.metrics() : undefined;
    if (metrics) setHeight(cover(metrics));
    // A frame change also covers a split keyboard and a fold or turn while it is up.
    const show = Keyboard.addListener(
      ios ? "keyboardWillChangeFrame" : "keyboardDidShow",
      (e) => setHeight(cover(e.endCoordinates)),
    );
    const hide = Keyboard.addListener(
      ios ? "keyboardWillHide" : "keyboardDidHide",
      () => setHeight(0),
    );
    return () => {
      show.remove();
      hide.remove();
      setHeight(0);
    };
  }, [active]);
  return height;
}

/**
 * A panel on the frame color that slides up from the bottom, for menus,
 * pickers, confirms and short forms. On a phone it is as wide as the screen
 * with square corners, on a wider one it is a card standing on the edge.
 */
export function Sheet({
  visible,
  onClose,
  onDismiss,
  title,
  description,
  icon,
  tone = "default",
  toolbar,
  footer,
  children,
  scroll = false,
  dismissable = true,
  inline = false,
}: {
  visible: boolean;
  onClose: () => void;
  onDismiss?: () => void;
  title?: string;
  description?: React.ReactNode;
  icon?: React.ReactNode;
  tone?: "default" | "destructive";
  /** Pinned over the body, like a search box. */
  toolbar?: React.ReactNode;
  /**
   * Pinned under the body, usually Cancel and a main action. Buttons in a
   * fragment share the width.
   */
  footer?: React.ReactNode;
  children?: React.ReactNode;
  scroll?: boolean;
  /** When false, tapping outside and the back button do nothing. */
  dismissable?: boolean;
  /**
   * Draw in the app's own window instead of a Modal. For a sheet mounted at the
   * root that must always take taps (an Android dialog window can miss them).
   */
  inline?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const win = useWindowInfo();
  const { width, height } = win;
  const shadow = useFloatShadow("dialog");
  const close = dismissable ? onClose : () => {};
  const shown = useKeyboardHeight(visible);
  // Android counts the keyboard from the top of the navigation bar.
  const keyboard =
    shown > 0 && Platform.OS === "android" ? shown + insets.bottom : shown;
  // On a bent fold the sheet keeps to one side, so it never lies on the crease.
  const area = panelArea(win.fold, width, height, keyboard);
  // Only the edges the sheet reaches have insets to keep clear of.
  const padLeft = area.x <= 0 ? insets.left : 0;
  const padRight = area.x + area.width >= width ? insets.right : 0;
  const padBottom = area.y + area.height >= height ? insets.bottom : 0;
  // Above a laptop fold the keyboard may not reach the sheet at all.
  const keyboardIn = keyboardOver(area, height, keyboard);
  // A full width sheet keeps its rows clear of a notch held sideways.
  const fullWidth =
    area.width <= SHEET_MAX_WIDTH + 2 * Math.max(padLeft, padRight);
  const shared =
    isValidElement<{ children?: React.ReactNode }>(footer) &&
    footer.type === Fragment
      ? Children.toArray(footer.props.children)
      : null;
  // On a short window any sheet can run past its cap, so it always scrolls.
  const scrolls = scroll || height < 500;
  useEffect(() => {
    if (!inline || !visible) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      close();
      return true;
    });
    return () => sub.remove();
  }, [inline, visible, close]);
  // On iOS a Modal can start with the size from before a fold or turn, so the
  // layer takes the measured window size instead of the Modal's.
  const layer = (
    <PaddedBox.Provider value={null}>
      <View
        style={
          inline
            ? { flex: 1, justifyContent: "flex-end" }
            : { width, height, justifyContent: "flex-end" }
        }
      >
        {/* Fills the whole window, so a sheet stopped short of the bottom
            never leaves a gap without the dim. */}
        <Pressable
          className="absolute inset-0 bg-overlay"
          onPress={close}
          // The X button closes too; the backdrop is skipped by screen readers.
          accessible={false}
          importantForAccessibility="no"
        />
        <View
          pointerEvents="box-none"
          style={{
            position: "absolute",
            left: area.x,
            top: area.y,
            width: area.width,
            height: area.height,
            justifyContent: "flex-end",
          }}
        >
          <View
            accessibilityViewIsModal
            onAccessibilityEscape={close}
            className={`overflow-hidden border-t border-line bg-frame ${fullWidth ? "" : "rounded-t-card border-l border-r"}`}
            style={{
              ...shadow,
              paddingBottom: Math.max(padBottom, keyboardIn),
              paddingLeft: fullWidth ? padLeft : 0,
              paddingRight: fullWidth ? padRight : 0,
              // 85% of the space above the keyboard, plus the part behind it.
              maxHeight: keyboardIn
                ? (area.height - keyboardIn) * 0.85 + keyboardIn
                : "85%",
              width: "100%",
              maxWidth: SHEET_MAX_WIDTH,
              alignSelf: "center",
            }}
          >
            {title ? (
              <View className="min-h-touch flex-row items-center gap-2 border-b border-line pl-3 pr-1">
                {icon ? <View className="shrink-0">{icon}</View> : null}
                <View className="min-w-0 flex-1 py-3">
                  <Text
                    weight="strong"
                    accessibilityRole="header"
                    className={`text-medium ${tone === "destructive" ? "text-error" : "text-fg"}`}
                  >
                    {title}
                  </Text>
                  {typeof description === "string" ? (
                    <Text className="text-normal text-fg-dim">
                      {description}
                    </Text>
                  ) : (
                    (description ?? null)
                  )}
                </View>
                {dismissable ? (
                  <IconButton
                    icon={XIcon}
                    label={t("ui.sheet.close")}
                    onPress={onClose}
                  />
                ) : null}
              </View>
            ) : null}
            {toolbar ? (
              <View className="border-b border-line p-2">{toolbar}</View>
            ) : null}
            {children ? (
              scrolls ? (
                <ScrollView
                  keyboardShouldPersistTaps="handled"
                  style={{ marginBottom: -LINE_WIDTH }}
                >
                  {children}
                </ScrollView>
              ) : (
                <Rows>{children}</Rows>
              )
            ) : null}
            {footer ? (
              <View
                className={`bg-frame p-3 ${children ? "border-t border-line" : ""} ${shared ? "flex-row gap-2" : ""}`}
              >
                {shared
                  ? shared.map((button, i) => (
                      <View key={i} className="min-w-0 flex-1">
                        {button}
                      </View>
                    ))
                  : footer}
              </View>
            ) : null}
          </View>
        </View>
      </View>
    </PaddedBox.Provider>
  );

  if (inline) {
    return visible ? (
      <View style={StyleSheet.absoluteFill} className="z-40">
        {layer}
      </View>
    ) : null;
  }
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={close}
      onDismiss={onDismiss}
      statusBarTranslucent
      navigationBarTranslucent
    >
      {layer}
    </Modal>
  );
}

/** Padded body for a Sheet that holds a form or text instead of rows. */
export function SheetBody({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <PaddedBox.Provider value="form">
      <View className={`gap-3 p-3 ${className ?? ""}`}>{children}</View>
    </PaddedBox.Provider>
  );
}

/** A tappable row inside a Sheet (icon + label, optional destructive). */
export function SheetRow({
  icon,
  label,
  description,
  onPress,
  destructive,
  selected,
  disabled,
  trailing,
}: {
  icon?: React.ReactNode;
  label: string;
  description?: string;
  onPress: () => void;
  destructive?: boolean;
  /** The current choice, with a check mark. */
  selected?: boolean;
  disabled?: boolean;
  trailing?: React.ReactNode;
}) {
  const color = useThemeColor();
  const height = useRowHeight();
  const ink = disabled ? "text-fg-dim" : destructive ? "text-error" : undefined;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected, disabled: !!disabled }}
      className={`${height} flex-row items-center gap-3 border-b border-line px-3 py-2 active:bg-hover`}
    >
      {icon ? <View className="w-4 items-center">{icon}</View> : null}
      <RowText label={label} description={description} className={ink} />
      {trailing ?? null}
      {selected ? <CheckIcon color={color("accent")} /> : null}
    </Pressable>
  );
}
