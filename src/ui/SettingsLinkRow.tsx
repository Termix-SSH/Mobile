import { Pressable } from "react-native";
import { ChevronRightIcon, type IconComponent } from "@/ui/icons";
import { useThemeColor } from "@/contexts/ThemeContext";
import { useRowBox, useRowHeight } from "./row";
import { RowText } from "./SettingRow";
import { Text } from "./Text";

/** A settings row that opens another screen or a sheet. */
export function SettingsLinkRow({
  label,
  description,
  icon: Icon,
  destructive,
  value,
  onPress,
  last,
  accessibilityLabel = label,
}: {
  label: string;
  description?: string;
  icon?: IconComponent | React.ComponentType<{ size?: number; color?: string }>;
  destructive?: boolean;
  /** Current value shown before the chevron. */
  value?: string;
  onPress: () => void;
  last?: boolean;
  accessibilityLabel?: string;
}) {
  const color = useThemeColor();
  const height = useRowHeight();
  const box = useRowBox(last);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      className={`${height} flex-row items-center gap-3 active:bg-hover ${box}`}
    >
      {Icon ? <Icon color={color(destructive ? "error" : "fg-dim")} /> : null}
      <RowText
        label={label}
        description={description}
        className={destructive ? "text-error" : undefined}
      />
      {value ? (
        <Text
          className="shrink text-normal text-fg-dim"
          style={{ maxWidth: "50%" }}
          numberOfLines={1}
        >
          {value}
        </Text>
      ) : null}
      <ChevronRightIcon color={color("fg-dim")} />
    </Pressable>
  );
}
