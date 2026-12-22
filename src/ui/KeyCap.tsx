import { Pressable, View, type PressableProps } from "react-native";
import { useThemeColor } from "@/contexts/ThemeContext";
import { hitSlopFor, MARK_WIDTH } from "@/constants/tokens";
import type { IconComponent } from "@/ui/icons";
import { Text } from "./Text";

export type KeyCapSize = "small" | "medium" | "large";

/** The smallest a key gets, both ways. */
export const KEY_CAP: Record<KeyCapSize, number> = {
  small: 32,
  medium: 36,
  large: 42,
};

const TEXT: Record<KeyCapSize, string> = {
  small: "text-small",
  medium: "text-normal",
  large: "text-medium",
};

const INK = {
  fg: "text-fg",
  "primary-fg": "text-primary-fg",
  "selected-fg": "text-selected-fg",
};

/** A key of an on screen keyboard, for key rows and pickers. */
export function KeyCap({
  label,
  icon: Icon,
  spoken,
  size = "medium",
  active,
  locked,
  more,
  className,
  ...props
}: Omit<PressableProps, "children"> & {
  label?: string;
  icon?: IconComponent;
  /** What a screen reader hears, when that is not the label. */
  spoken?: string;
  size?: KeyCapSize;
  /** Held down for the next key, or on. */
  active?: boolean;
  /** Stays on until it is pressed again: a bar under the label. */
  locked?: boolean;
  /** A dot in the corner, for a key with more behind a long press. */
  more?: boolean;
  className?: string;
}) {
  const color = useThemeColor();
  const least = KEY_CAP[size];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spoken ?? label}
      accessibilityState={
        active === undefined ? undefined : { selected: active }
      }
      focusable={false}
      hitSlop={{ top: hitSlopFor(least), bottom: hitSlopFor(least) }}
      {...props}
      style={{ minWidth: least, minHeight: least }}
      className={`flex-row items-center justify-center gap-1 rounded-control border border-line px-2 ${active ? "bg-selected" : "bg-hover active:bg-primary"} ${className ?? ""}`}
    >
      {({ pressed }) => {
        const ink = active ? "selected-fg" : pressed ? "primary-fg" : "fg";
        return (
          <>
            {Icon ? <Icon size={14} color={color(ink)} /> : null}
            {label && !(Icon && spoken) ? (
              <Text className={`text-center ${TEXT[size]} ${INK[ink]}`}>
                {label}
              </Text>
            ) : null}
            {locked ? (
              <View
                testID="key-locked"
                className="absolute inset-x-1 bottom-0 bg-selected-fg"
                style={{ height: MARK_WIDTH }}
              />
            ) : null}
            {more ? (
              <View
                pointerEvents="none"
                className="absolute right-1 top-1 h-1 w-1 rounded-pill bg-fg-dim"
              />
            ) : null}
          </>
        );
      }}
    </Pressable>
  );
}
