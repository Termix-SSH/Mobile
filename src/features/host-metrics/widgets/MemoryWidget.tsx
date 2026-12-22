import { MeterIcon } from "@/ui/icons";
import { ServerMetrics } from "@/types";
import { Meter, Sparkline, Text } from "@/ui";
import { WidgetCard, Stats } from "./WidgetCard";
import { t } from "@/i18n";

const gib = (n: number | null | undefined) =>
  n == null ? null : `${Number(n).toFixed(1)} GiB`;

export function MemoryWidget({
  metrics,
  history,
}: {
  metrics: ServerMetrics;
  history?: number[];
}) {
  const mem = metrics.memory;
  const percent = Number(mem?.percent ?? 0);

  return (
    <WidgetCard
      icon={MeterIcon}
      title={t("hostMetrics.widgets.memoryWidget.memory")}
      trailing={
        <Text className="text-small text-fg-dim">{percent.toFixed(0)}%</Text>
      }
    >
      {history && history.length > 1 ? (
        <Sparkline data={history} max={100} byState />
      ) : null}
      <Meter
        percent={percent}
        name={t("hostMetrics.widgets.memoryWidget.memory")}
      />
      <Stats
        items={[
          {
            label: t("hostMetrics.widgets.memoryWidget.used"),
            value: gib(mem?.usedGiB),
          },
          {
            label: t("hostMetrics.widgets.memoryWidget.total"),
            value: gib(mem?.totalGiB),
          },
          {
            label: t("hostMetrics.widgets.memoryWidget.cached"),
            value: gib(mem?.cachedGiB),
          },
          {
            label: t("hostMetrics.widgets.memoryWidget.free"),
            value: gib(mem?.freeGiB),
          },
        ]}
      />
    </WidgetCard>
  );
}
