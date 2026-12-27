import { Pressable, View } from "react-native";
import { type IconComponent } from "@/ui/icons";
import { useThemeColor } from "@/contexts/ThemeContext";
import { useFieldLabel } from "./Field";
import { Text } from "./Text";

/** Picks one of two to four short choices that all stay in sight. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  disabled,
  accessibilityLabel,
  className,
}: {
  options: readonly { value: T; label: string; icon?: IconComponent }[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
  accessibilityLabel?: string;
  className?: string;
}) {
  const color = useThemeColor();
  const label = useFieldLabel();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel ?? label ?? undefined}
      className={`flex-row ${className ?? ""}`}
    >
      {options.map(({ value: id, label: text, icon: Icon }, index) => {
        const on = id === value;
        const ink = disabled ? "fg-dim" : on ? "selected-fg" : "fg-dim";
        // Each item draws its right line, the first one the left line too.
        const corners = [
          index === 0 ? "rounded-l-control border-l" : "",
          index === options.length - 1 ? "rounded-r-control" : "",
        ].join(" ");
        return (
          <Pressable
            key={id}
            disabled={disabled}
            onPress={() => onChange(id)}
            accessibilityRole="radio"
            accessibilityLabel={text}
            accessibilityState={{ checked: on, disabled: !!disabled }}
            className={`min-h-touch flex-1 flex-row items-center justify-center gap-1 border-b border-r border-t border-line px-2 ${corners} ${on ? "bg-selected" : "bg-field active:bg-hover"}`}
          >
            {Icon ? <Icon color={color(ink)} /> : null}
            <Text
              weight={on ? "strong" : "normal"}
              numberOfLines={1}
              className="shrink text-normal"
              style={{ color: color(ink) }}
            >
              {text}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
