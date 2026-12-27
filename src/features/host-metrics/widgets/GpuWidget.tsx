import { View } from "react-native";
import { ZapIcon } from "@/ui/icons";
import { ServerMetrics } from "@/types";
import { Meter } from "@/ui";
import { WidgetCard, Stats } from "./WidgetCard";
import { t } from "@/i18n";

const num = (n: number | null, unit: string, digits = 0) =>
  n == null ? null : `${n.toFixed(digits)} ${unit}`;

export function GpuWidget({ metrics }: { metrics: ServerMetrics }) {
  const gpu = metrics.gpu;
  if (!gpu || gpu.source === "none" || !gpu.gpus.length) return null;

  return (
    <WidgetCard
      icon={ZapIcon}
      title={
        gpu.gpus.length > 1
          ? t("hostMetrics.widgets.gpuWidget.gpus", { count: gpu.gpus.length })
          : t("hostMetrics.widgets.gpuWidget.gpu")
      }
    >
      {gpu.gpus.map((g) => (
        <View key={g.uuid || g.index} className="gap-2">
          <Meter percent={g.utilizationPercent} label={g.name} />
          <Stats
            items={[
              {
                label: t("hostMetrics.widgets.gpuWidget.memory"),
                value:
                  g.memoryUsedMiB != null && g.memoryTotalMiB != null
                    ? `${(g.memoryUsedMiB / 1024).toFixed(1)} / ${(g.memoryTotalMiB / 1024).toFixed(1)} GiB`
                    : null,
              },
              {
                label: t("hostMetrics.widgets.gpuWidget.temp"),
                value: num(g.temperatureCelsius, "°C"),
              },
              {
                label: t("hostMetrics.widgets.gpuWidget.power"),
                value:
                  g.powerDrawWatts == null
                    ? null
                    : g.powerLimitWatts
                      ? `${g.powerDrawWatts.toFixed(0)} / ${g.powerLimitWatts.toFixed(0)} W`
                      : `${g.powerDrawWatts.toFixed(0)} W`,
              },
              {
                label: t("hostMetrics.widgets.gpuWidget.fan"),
                value: num(g.fanPercent, "%"),
              },
            ]}
          />
        </View>
      ))}
    </WidgetCard>
  );
}
