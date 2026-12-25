import { useState } from "react";
import { View, type GestureResponderEvent } from "react-native";
import { SIZES, SPACE } from "@/constants/tokens";
const STEP_MS = 5000;

/** Where something that plays is, in ms. Tap or drag to go somewhere else. */
export function SeekBar({
  position,
  duration,
  label,
  format,
  onSeek,
}: {
  position: number;
  duration: number;
  /** What a screen reader hears. */
  label: string;
  format: (ms: number) => string;
  onSeek: (position: number) => void;
}) {
  const [width, setWidth] = useState(0);
  const [dragged, setDragged] = useState<number | null>(null);
  const shown = dragged ?? position;
  const part = duration > 0 ? Math.min(1, Math.max(0, shown / duration)) : 0;

  const timeAt = (event: GestureResponderEvent) =>
    width > 0
      ? Math.min(1, Math.max(0, event.nativeEvent.locationX / width)) * duration
      : 0;

  return (
    <View
      testID="seek-bar"
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: `${format(shown)} / ${format(duration)}` }}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={({ nativeEvent }) =>
        onSeek(
          position +
            (nativeEvent.actionName === "increment" ? STEP_MS : -STEP_MS),
        )
      }
      className="h-touch flex-1 justify-center"
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(event) => setDragged(timeAt(event))}
      onResponderMove={(event) => setDragged(timeAt(event))}
      onResponderTerminate={() => setDragged(null)}
      onResponderRelease={(event) => {
        onSeek(timeAt(event));
        setDragged(null);
      }}
    >
      {/* The bar itself takes every touch, so positions are its own. */}
      <View
        pointerEvents="none"
        className="overflow-hidden rounded-pill bg-line"
        style={{ height: SPACE[1] }}
      >
        <View
          className="h-full bg-accent"
          style={{ width: `${part * 100}%` }}
        />
      </View>
      <View
        pointerEvents="none"
        className="absolute rounded-pill bg-accent"
        style={{
          width: SPACE[3],
          height: SPACE[3],
          top: (SIZES.touch - SPACE[3]) / 2,
          left: part * Math.max(0, width - SPACE[3]),
        }}
      />
    </View>
  );
}
