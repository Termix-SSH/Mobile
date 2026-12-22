import { View, type ViewProps } from "react-native";
import { LINE_WIDTH } from "@/constants/tokens";

/**
 * What a finger drags to size two panes. It is the one line between them, with
 * a small grip on top that takes no room. On a fold it fills the crease.
 */
export function DragHandle({
  dragging,
  crease,
  locked,
  width = LINE_WIDTH,
  className,
  style,
  ...props
}: ViewProps & {
  dragging?: boolean;
  /** The strip of a folded screen, as wide as `width`. */
  crease?: boolean;
  /** Only the line, nothing to drag. */
  locked?: boolean;
  width?: number;
  className?: string;
}) {
  const wide = crease || width > LINE_WIDTH;
  return (
    <View
      {...props}
      className={`items-center justify-center ${wide ? "bg-frame" : dragging ? "bg-accent" : "bg-line"} ${className ?? ""}`}
      // Above both panes, so the grip and its touch area win.
      style={[{ width, zIndex: 2, overflow: "visible" }, style]}
    >
      {locked ? (
        wide ? (
          <View testID="drag-line" className="flex-1 border-l border-line" />
        ) : null
      ) : (
        <View
          testID="drag-grip"
          className={`absolute h-6 w-1 rounded-pill ${dragging ? "bg-accent" : "bg-fg-dim"}`}
        />
      )}
    </View>
  );
}
