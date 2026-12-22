import { Pressable, View } from "react-native";
import { CheckIcon, DashIcon } from "@/ui/icons";
import { useThemeColor } from "@/contexts/ThemeContext";
import { hitSlopFor, LINE_WIDTH, SIZES, SPACE } from "@/constants/tokens";
import { useFieldLabel } from "./Field";

interface ToggleProps {
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
  accessibilityLabel?: string;
}

/** On or off, right away: the accent track when on. */
export function Switch({
  checked,
  onChange,
  disabled,
  accessibilityLabel,
}: ToggleProps) {
  const label = useFieldLabel();
  const color = useThemeColor();
  return (
    <Pressable
      disabled={disabled}
      onPress={() => onChange(!checked)}
      hitSlop={hitSlopFor(SPACE[4])}
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel ?? label ?? undefined}
      accessibilityState={{ checked, disabled: !!disabled }}
      className={`justify-center self-start rounded-pill border ${checked ? "border-accent bg-accent" : "border-line bg-field"} ${disabled ? "opacity-50" : ""}`}
      style={{ width: SIZES.control, height: SPACE[4] }}
    >
      <View
        className="rounded-pill"
        style={{
          width: SPACE[3],
          height: SPACE[3],
          backgroundColor: color(checked ? "accent-fg" : "fg-dim"),
          // One line width from the line on either side.
          marginLeft: checked
            ? SIZES.control - SPACE[3] - LINE_WIDTH * 3
            : LINE_WIDTH,
        }}
      />
    </Pressable>
  );
}

/** The old name of Switch. */
export const FakeSwitch = Switch;

export function Checkbox({
  checked,
  onChange,
  disabled,
  accessibilityLabel,
}: Omit<ToggleProps, "checked"> & {
  /** "mixed" when only some of the things under it are picked. */
  checked: boolean | "mixed";
}) {
  const label = useFieldLabel();
  const color = useThemeColor();
  const Mark = checked === "mixed" ? DashIcon : CheckIcon;
  return (
    <Pressable
      disabled={disabled}
      onPress={() => onChange(checked !== true)}
      hitSlop={hitSlopFor(SPACE[4])}
      accessibilityRole="checkbox"
      accessibilityLabel={accessibilityLabel ?? label ?? undefined}
      accessibilityState={{ checked, disabled: !!disabled }}
      className={`h-4 w-4 items-center justify-center rounded-control border ${checked ? "border-accent bg-accent" : "border-line bg-field"} ${disabled ? "opacity-50" : ""}`}
    >
      {checked ? <Mark size={SPACE[3]} color={color("accent-fg")} /> : null}
    </Pressable>
  );
}
