import { useMemo, useRef, useState } from "react";
import { PanResponder, type ViewStyle } from "react-native";
import { SPACE } from "@/constants/tokens";
import { DragHandle } from "@/ui";

/** Step for the screen reader increment and decrement actions. */
const A11Y_STEP = 40;

/**
 * Drag handle between two panes. Reports how far it moved since the drag
 * started. On a fold it fills the crease, otherwise it is the line between them.
 */
export function SplitDivider({
  label,
  style,
  width,
  crease = false,
  locked = false,
  onStart,
  onMove,
  onEnd,
}: {
  label: string;
  style?: ViewStyle;
  /** Width of the handle. A crease passes its own width. */
  width?: number;
  crease?: boolean;
  /** Can't be dragged, like on a half folded screen. Shows a line down its middle. */
  locked?: boolean;
  onStart: () => void;
  onMove: (dx: number) => void;
  onEnd: (dx: number) => void;
}) {
  const [dragging, setDragging] = useState(false);
  const handlers = useRef({ onStart, onMove, onEnd });
  handlers.current = { onStart, onMove, onEnd };
  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        // A terminal under the finger must not take the drag over.
        onPanResponderTerminationRequest: () => false,
        onShouldBlockNativeResponder: () => true,
        onPanResponderGrant: () => {
          setDragging(true);
          handlers.current.onStart();
        },
        onPanResponderMove: (_, g) => handlers.current.onMove(g.dx),
        onPanResponderRelease: (_, g) => {
          setDragging(false);
          handlers.current.onEnd(g.dx);
        },
        onPanResponderTerminate: (_, g) => {
          setDragging(false);
          handlers.current.onEnd(g.dx);
        },
      }),
    [],
  );
  const step = (dx: number) => {
    onStart();
    onMove(dx);
    onEnd(dx);
  };
  if (locked) {
    // Locking mid drag drops the handle the finger was on, so its release never comes.
    if (dragging) setDragging(false);
    return (
      <DragHandle
        locked
        crease={crease}
        width={width}
        style={style}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      />
    );
  }
  return (
    <DragHandle
      {...pan.panHandlers}
      dragging={dragging}
      crease={crease}
      width={width}
      style={style}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={(e) =>
        step(e.nativeEvent.actionName === "increment" ? A11Y_STEP : -A11Y_STEP)
      }
      hitSlop={crease ? undefined : { left: SPACE[3], right: SPACE[3] }}
    />
  );
}
