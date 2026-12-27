import { View } from "react-native";
import { Card, Text } from "@/ui";
import type { IconComponent } from "@/ui/icons";

/** The card every stats widget sits in. */
export function WidgetCard({
  icon,
  title,
  trailing,
  bodyClassName,
  children,
}: {
  icon: IconComponent;
  title: string;
  trailing?: React.ReactNode;
  bodyClassName?: string;
  children?: React.ReactNode;
}) {
  return (
    <Card
      title={title}
      icon={icon}
      actions={trailing ? <View className="pr-2">{trailing}</View> : undefined}
      bodyClassName={bodyClassName}
    >
      {children}
    </Card>
  );
}

/** Small label and value pairs under a meter. */
export function Stats({
  items,
}: {
  items: { label: string; value: string | null | undefined }[];
}) {
  const shown = items.filter((i) => i.value != null && i.value !== "");
  if (!shown.length) return null;
  return (
    <View className="flex-row flex-wrap gap-x-4 gap-y-1">
      {shown.map((i) => (
        <View key={i.label}>
          <Text className="text-small text-fg-dim">{i.label}</Text>
          <Text className="text-normal">{i.value}</Text>
        </View>
      ))}
    </View>
  );
}
