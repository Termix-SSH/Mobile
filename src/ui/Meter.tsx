import { useEffect, useState } from "react";
import { Animated, View } from "react-native";
import { useThemeColor } from "@/contexts/ThemeContext";
import { useReduceMotion } from "./motion";
import { Text } from "./Text";

export type MeterTone = "ok" | "warn" | "error" | "none";

/** The state a usage percent is in: ok, then warn from 75, error from 90. */
export function meterTone(percent: number | null): MeterTone {
  if (percent === null) return "none";
  if (percent >= 90) return "error";
  if (percent >= 75) return "warn";
  return "ok";
}

const FILL: Record<MeterTone | "accent", string> = {
  ok: "bg-ok",
  warn: "bg-warn",
  error: "bg-error",
  none: "bg-fg-dim",
  accent: "bg-accent",
};

const clamp = (percent: number | null) =>
  Math.min(100, Math.max(0, percent ?? 0));

/** How full something is. With a label, the label and value sit above it. */
export function Meter({
  percent,
  fill,
  label,
  name,
  value,
  className,
}: {
  percent: number | null;
  /** Defaults to the state the percent is in. */
  fill?: MeterTone | "accent";
  label?: string;
  /** What a screen reader hears when there is no label. */
  name?: string;
  /** Text for the value, like "3.1 of 8 GB". Defaults to the percent. */
  value?: string;
  className?: string;
}) {
  const full = clamp(percent);
  const spoken = label ?? name;
  const text = value ?? (percent === null ? "-" : `${Math.round(full)}%`);
  return (
    <View
      accessible={!!spoken}
      accessibilityRole={spoken ? "progressbar" : undefined}
      accessibilityLabel={spoken}
      accessibilityValue={spoken ? { text } : undefined}
      className={`w-full gap-1 ${className ?? ""}`}
    >
      {label ? (
        <View className="flex-row items-baseline justify-between gap-2">
          <Text className="text-small text-fg-dim">{label}</Text>
          <Text className="text-small">{text}</Text>
        </View>
      ) : null}
      <View className="h-1 overflow-hidden rounded-pill bg-hover">
        <View
          testID="meter-fill"
          className={`h-1 rounded-pill ${FILL[fill ?? meterTone(percent)]}`}
          style={{ width: `${full}%` }}
        />
      </View>
    </View>
  );
}

/** How far a job is. Without a percent a piece of it moves across. */
export function ProgressBar({
  percent,
  label,
  className,
}: {
  /** Null while nobody knows how long it takes. */
  percent: number | null;
  /** What a screen reader hears. */
  label: string;
  className?: string;
}) {
  const still = useReduceMotion();
  const accent = useThemeColor()("accent");
  const [width, setWidth] = useState(0);
  const [at] = useState(() => new Animated.Value(0));
  const moving = percent === null && !still && width > 0;
  useEffect(() => {
    if (!moving) return;
    const run = Animated.loop(
      Animated.timing(at, {
        toValue: 1,
        duration: 1500,
        useNativeDriver: true,
      }),
    );
    run.start();
    return () => {
      run.stop();
      at.setValue(0);
    };
  }, [moving, at]);
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={
        percent === null
          ? undefined
          : { min: 0, max: 100, now: Math.round(clamp(percent)) }
      }
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      className={`h-1 w-full overflow-hidden rounded-pill bg-hover ${className ?? ""}`}
    >
      {percent === null ? (
        <Animated.View
          testID="progress-unknown"
          style={{
            height: "100%",
            width: "33%",
            backgroundColor: accent,
            transform: [
              {
                translateX: at.interpolate({
                  inputRange: [0, 1],
                  // Still, it sits in the middle.
                  outputRange: still
                    ? [width / 3, width / 3]
                    : [-width / 3, width],
                }),
              },
            ],
          }}
        />
      ) : (
        <View
          testID="progress-fill"
          className="h-1 rounded-pill bg-accent"
          style={{ width: `${clamp(percent)}%` }}
        />
      )}
    </View>
  );
}
