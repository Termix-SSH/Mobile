import { Pressable, ScrollView, View } from "react-native";
import { MARK_WIDTH } from "@/constants/tokens";
import { Text } from "./Text";

/**
 * Tab strip: text tabs with an accent mark under the active one, on the one
 * line that ends the strip.
 * "fill" spreads the tabs across the row, otherwise the strip scrolls.
 */
export function Tabs<T extends string>({
  options,
  value,
  onChange,
  fill = true,
  size = "default",
  className,
}: {
  options: { id: T; label: string; icon?: React.ReactNode }[];
  value: T;
  onChange: (id: T) => void;
  fill?: boolean;
  size?: "default" | "sm";
  className?: string;
}) {
  const items = options.map((opt) => {
    const active = opt.id === value;
    return (
      <Pressable
        key={opt.id}
        onPress={() => onChange(opt.id)}
        accessibilityRole="tab"
        accessibilityState={{ selected: active }}
        className={`${size === "sm" ? "min-h-tool-row" : "min-h-touch"} flex-row items-center justify-center gap-1 px-3 active:bg-hover ${fill ? "flex-1" : ""}`}
      >
        {opt.icon ?? null}
        <Text
          weight={active ? "strong" : "normal"}
          numberOfLines={1}
          className={`text-normal ${active ? "text-fg" : "text-fg-dim"}`}
        >
          {opt.label}
        </Text>
        {active ? (
          <View
            className="absolute inset-x-0 bottom-0 bg-accent"
            style={{ height: MARK_WIDTH }}
          />
        ) : null}
      </Pressable>
    );
  });

  if (fill) {
    return (
      <View
        accessibilityRole="tablist"
        className={`flex-row border-b border-line ${className ?? ""}`}
      >
        {items}
      </View>
    );
  }
  return (
    <View className={`border-b border-line ${className ?? ""}`}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        accessibilityRole="tablist"
      >
        {items}
      </ScrollView>
    </View>
  );
}
