import { useMemo, useRef, useState } from "react";
import { PanResponder, View } from "react-native";
import { SPACE } from "@/constants/tokens";
import type { CompanionDef, CompanionProps } from "@/core/features/types";
import { DragHandle, Pane } from "@/ui";
import { t } from "@/i18n";

export const MIN_COMPANION = 280;

/** Keeps a panel between the smallest width and 60 percent of the screen. */
export function clampCompanion(size: number, screenWidth: number): number {
  const max = Math.max(MIN_COMPANION, Math.floor(screenWidth * 0.6));
  return Math.round(Math.min(max, Math.max(MIN_COMPANION, size)));
}

/** A companion panel beside a tab on a tablet, with an edge to drag its width. */
export function CompanionPane({
  def,
  screenWidth,
  side,
  props,
}: {
  def: CompanionDef;
  screenWidth: number;
  side: "left" | "right";
  props: CompanionProps;
}) {
  const start = def.layout?.().size ?? 380;
  const [width, setWidth] = useState(() => clampCompanion(start, screenWidth));
  const base = useRef(width);
  const latest = useRef(width);
  latest.current = width;
  const [dragging, setDragging] = useState(false);

  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: () => {
          base.current = latest.current;
          setDragging(true);
        },
        onPanResponderMove: (_, g) => {
          const delta = side === "right" ? -g.dx : g.dx;
          setWidth(clampCompanion(base.current + delta, screenWidth));
        },
        onPanResponderRelease: () => {
          setDragging(false);
          def.onResize?.(latest.current);
        },
        onPanResponderTerminate: () => {
          setDragging(false);
          def.onResize?.(latest.current);
        },
      }),
    [def, side, screenWidth],
  );

  const handle = (
    <DragHandle
      {...pan.panHandlers}
      dragging={dragging}
      accessibilityRole="adjustable"
      accessibilityLabel={t("sessions.companionPane.resizeThePanel", {
        title: def.title,
      })}
      hitSlop={{ left: SPACE[3], right: SPACE[3] }}
    />
  );

  const Body = def.component;
  return (
    <View
      style={{
        width,
        flexDirection: side === "right" ? "row" : "row-reverse",
      }}
    >
      {handle}
      <Pane className="flex-1">
        <Body {...props} />
      </Pane>
    </View>
  );
}
