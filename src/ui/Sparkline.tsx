import { View } from "react-native";
import { LINE_WIDTH } from "@/constants/tokens";
import { useThemeColor } from "@/contexts/ThemeContext";
import { meterTone } from "./Meter";

/**
 * A small trend made of bars, one per sample, scaled to the biggest value or to
 * `max`. With `byState` each bar takes the color of how full it is.
 */
export function Sparkline({
  data,
  height = 28,
  max: fixedMax,
  byState,
  label,
}: {
  data: number[];
  height?: number;
  /** Top of the scale, like 100 for percent. */
  max?: number;
  byState?: boolean;
  /** What a screen reader hears. */
  label?: string;
}) {
  const color = useThemeColor();
  const max = fixedMax ?? Math.max(1, ...data);
  return (
    <View
      accessible={!!label}
      accessibilityLabel={label}
      className="flex-row items-end"
      style={{ height, gap: LINE_WIDTH }}
    >
      {data.map((v, i) => {
        const tone = meterTone(v);
        return (
          <View
            key={i}
            style={{
              flex: 1,
              height: Math.max(1, (Math.min(v, max) / max) * height),
              backgroundColor: color(
                byState && tone !== "none" ? tone : "accent",
              ),
            }}
          />
        );
      })}
    </View>
  );
}
