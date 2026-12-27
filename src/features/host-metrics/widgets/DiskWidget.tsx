import { View } from "react-native";
import { DatabaseIcon } from "@/ui/icons";
import { ServerMetrics } from "@/types";
import { Meter, Sparkline, Text } from "@/ui";
import { WidgetCard, Stats } from "./WidgetCard";
import { t } from "@/i18n";

export function DiskWidget({
  metrics,
  history,
}: {
  metrics: ServerMetrics;
  history?: number[];
}) {
  const disk = metrics.disk;
  const percent = Number(disk?.percent ?? 0);
  // The main mount is already the meter above.
  const others = (disk?.filesystems ?? []).filter(
    (fs) => fs.mount !== (disk?.mount ?? "/"),
  );

  return (
    <WidgetCard
      icon={DatabaseIcon}
      title={
        disk?.mount
          ? t("hostMetrics.widgets.diskWidget.disk", { mount: disk.mount })
          : t("hostMetrics.widgets.diskWidget.disk2")
      }
      trailing={
        <Text className="text-small text-fg-dim">{percent.toFixed(0)}%</Text>
      }
    >
      {history && history.length > 1 ? (
        <Sparkline data={history} max={100} byState />
      ) : null}
      <Meter
        percent={percent}
        name={t("hostMetrics.widgets.diskWidget.disk2")}
      />
      <Stats
        items={[
          {
            label: t("hostMetrics.widgets.diskWidget.used"),
            value: disk?.usedHuman,
          },
          {
            label: t("hostMetrics.widgets.diskWidget.total"),
            value: disk?.totalHuman,
          },
          {
            label: t("hostMetrics.widgets.diskWidget.free"),
            value: disk?.availableHuman,
          },
        ]}
      />
      {others.length ? (
        <View className="gap-3">
          {others.map((fs) => (
            <Meter
              key={`${fs.filesystem}-${fs.mount}`}
              percent={Number(fs.percent ?? 0)}
              label={fs.label || fs.mount}
              value={`${fs.usedHuman ?? "-"} / ${fs.totalHuman ?? "-"}`}
            />
          ))}
        </View>
      ) : null}
    </WidgetCard>
  );
}
