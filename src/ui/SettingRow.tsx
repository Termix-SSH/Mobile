import { View } from "react-native";
import { Badge } from "./Badge";
import { useRowBox, useRowHeight } from "./row";
import { Text } from "./Text";

/** The name of a row, with one quiet line under it. */
export function RowText({
  label,
  description,
  badge,
  className,
}: {
  label: string;
  description?: string;
  badge?: string;
  className?: string;
}) {
  return (
    <View className="min-w-0 flex-1">
      <View className="flex-row items-center gap-2">
        <Text className={`shrink text-normal ${className ?? "text-fg"}`}>
          {label}
        </Text>
        {badge ? <Badge variant="accent">{badge}</Badge> : null}
      </View>
      {description ? (
        <Text className="text-small text-fg-dim">{description}</Text>
      ) : null}
    </View>
  );
}

/** One setting: its name on the left, a small control on the right. */
export function SettingRow({
  label,
  description,
  badge,
  children,
  last,
}: {
  label: string;
  description?: string;
  badge?: string;
  children: React.ReactNode;
  last?: boolean;
}) {
  const height = useRowHeight();
  const box = useRowBox(last);
  return (
    <View className={`${height} flex-row items-center gap-3 ${box}`}>
      <RowText label={label} description={description} badge={badge} />
      <View className="shrink-0">{children}</View>
    </View>
  );
}

/** Something to read, not to change: its name on the left, the value beside it. */
export function DetailRow({
  label,
  value,
  last,
}: {
  label: string;
  value: string;
  last?: boolean;
}) {
  const height = useRowHeight();
  const box = useRowBox(last);
  return (
    <View className={`${height} flex-row items-center gap-3 ${box}`}>
      <Text className="shrink-0 text-normal text-fg-dim">{label}</Text>
      <Text selectable className="min-w-0 flex-1 text-right text-normal">
        {value}
      </Text>
    </View>
  );
}
