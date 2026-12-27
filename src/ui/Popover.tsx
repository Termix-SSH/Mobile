import { useState } from "react";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import { useWindowInfo } from "@/utils/window-class";
import { areaAt } from "@/utils/fold";
import { SIZES, SPACE } from "@/constants/tokens";
import { t } from "@/i18n";
import { FLOAT, useFloatShadow } from "./float";

export interface PopoverAnchor {
  /** Window coordinates, from measureInWindow. */
  x: number;
  y: number;
  width: number;
}

/**
 * A small panel just above a control, like key variants on a long
 * press. Tapping anywhere else closes it. It sits in its own layer so a
 * scrolling row can't clip it.
 */
export function Popover({
  anchor,
  onClose,
  height = SIZES.touch,
  children,
}: {
  anchor: PopoverAnchor | null;
  onClose: () => void;
  /** Height of the panel, to sit it just above the anchor. */
  height?: number;
  children: React.ReactNode;
}) {
  const shadow = useFloatShadow("menu");
  const win = useWindowInfo();
  const [panelWidth, setPanelWidth] = useState(0);
  // Keeps a panel near an edge inside the window, and on the anchor's side of a bent fold.
  const area = anchor
    ? areaAt(win.fold, anchor, win.width, win.height)
    : { x: 0, width: win.width };
  const left = anchor
    ? Math.max(
        area.x + SPACE[1],
        Math.min(
          anchor.x - SPACE[1],
          area.x + area.width - panelWidth - SPACE[1],
        ),
      )
    : 0;
  return (
    <Modal
      visible={anchor !== null}
      transparent
      animationType="none"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={{ flex: 1 }}>
        {/* Beside the panel, not around it, so a screen reader reaches both. */}
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityLabel={t("ui.popover.close")}
        />
        {anchor ? (
          <View
            onLayout={(e) => setPanelWidth(e.nativeEvent.layout.width)}
            className={`overflow-hidden rounded-card ${FLOAT}`}
            style={{
              ...shadow,
              position: "absolute",
              left,
              top: Math.max(SPACE[1], anchor.y - height - SPACE[2]),
              flexDirection: "row",
            }}
          >
            {children}
          </View>
        ) : null}
      </View>
    </Modal>
  );
}
