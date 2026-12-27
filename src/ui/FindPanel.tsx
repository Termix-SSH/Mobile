import { useEffect } from "react";
import {
  BackHandler,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SIZES, SPACE } from "@/constants/tokens";
import { t } from "@/i18n";
import { panelArea } from "@/utils/fold";
import { useWindowInfo } from "@/utils/window-class";
import { FLOAT, useFloatShadow } from "./float";
import { PaddedBox } from "./row";
import { useKeyboardHeight } from "./Sheet";
import { Text } from "./Text";

/**
 * The small panel of Find anything, over the page: a search field, one line and
 * the list under it. It stays clear of the keyboard and of a bent fold.
 */
export function FindPanel({
  search,
  onClose,
  children,
}: {
  search: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const win = useWindowInfo();
  const shadow = useFloatShadow("dialog");
  const shown = useKeyboardHeight(true);
  // Android counts the keyboard from the top of the navigation bar.
  const keyboard =
    shown > 0 && Platform.OS === "android" ? shown + insets.bottom : shown;
  const area = panelArea(win.fold, win.width, win.height, keyboard);
  const top = Math.max(area.y, insets.top) + SPACE[2];
  const bottom = Math.min(
    area.y + area.height,
    win.height - Math.max(keyboard, insets.bottom),
  );

  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [onClose]);

  return (
    <PaddedBox.Provider value={null}>
      <View style={StyleSheet.absoluteFill} className="z-50">
        <Pressable
          className="absolute inset-0 bg-overlay"
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t("ui.sheet.close")}
        />
        <View
          pointerEvents="box-none"
          style={{
            position: "absolute",
            left: area.x + insets.left + SPACE[2],
            width: area.width - insets.left - insets.right - SPACE[2] * 2,
            top,
            height: Math.max(0, bottom - top - SPACE[2]),
            alignItems: "center",
          }}
        >
          <View
            accessibilityViewIsModal
            onAccessibilityEscape={onClose}
            className={`w-full shrink overflow-hidden rounded-card ${FLOAT}`}
            style={[shadow, { maxWidth: SIZES.dialog }]}
          >
            <View className="border-b border-line p-2">{search}</View>
            <ScrollView
              className="shrink"
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
            >
              {children}
            </ScrollView>
          </View>
        </View>
      </View>
    </PaddedBox.Provider>
  );
}

/** The quiet name over one group of results. */
export function FindHeading({ children }: { children: string }) {
  return (
    <Text
      accessibilityRole="header"
      className="px-3 pb-1 pt-3 text-small text-fg-dim"
    >
      {children}
    </Text>
  );
}
