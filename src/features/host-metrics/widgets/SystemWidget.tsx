import { View } from "react-native";
import { ServerIcon } from "@/ui/icons";
import { ServerMetrics } from "@/types";
import { Text } from "@/ui";
import { WidgetCard } from "./WidgetCard";
import { t } from "@/i18n";

function Row({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <View className="flex-row justify-between gap-3">
      <Text className="text-normal text-fg-dim">{label}</Text>
      <Text selectable className="flex-1 text-right text-normal">
        {value}
      </Text>
    </View>
  );
}

export function SystemWidget({ metrics }: { metrics: ServerMetrics }) {
  const sys = metrics.system;

  return (
    <WidgetCard
      icon={ServerIcon}
      title={t("hostMetrics.widgets.systemWidget.system")}
    >
      <Row
        label={t("hostMetrics.widgets.systemWidget.hostname")}
        value={sys?.hostname}
      />
      <Row label={t("hostMetrics.widgets.systemWidget.os")} value={sys?.os} />
      <Row
        label={t("hostMetrics.widgets.systemWidget.kernel")}
        value={sys?.kernel}
      />
      <Row
        label={t("hostMetrics.widgets.systemWidget.arch")}
        value={sys?.arch}
      />
      {!sys?.hostname && !sys?.os && !sys?.kernel ? (
        <Text className="text-normal text-fg-dim">
          {t("hostMetrics.widgets.systemWidget.noSystemInfo")}
        </Text>
      ) : null}
    </WidgetCard>
  );
}
