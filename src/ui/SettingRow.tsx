import { View } from "react-native";
import { Badge } from "./Badge";
import { useRowBleed, useRowHeight } from "./row";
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
  const bleed = useRowBleed();
  return (
    <View
      className={`${height} flex-row items-center gap-3 py-2 ${bleed} ${last ? "" : "border-b border-line"}`}
    >
      <RowText label={label} description={description} badge={badge} />
      <View className="shrink-0">{children}</View>
    </View>
  );
}
