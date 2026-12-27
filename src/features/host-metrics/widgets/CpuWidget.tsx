import { CpuIcon } from "@/ui/icons";
import { ServerMetrics } from "@/types";
import { Meter, Sparkline, Text } from "@/ui";
import { WidgetCard, Stats } from "./WidgetCard";
import { t } from "@/i18n";

const pct = (n: number) => `${n.toFixed(0)}%`;

export function CpuWidget({
  metrics,
  history,
}: {
  metrics: ServerMetrics;
  history?: number[];
}) {
  const cpu = metrics.cpu;
  const percent = Number(cpu?.percent ?? 0);
  const perCore = (cpu?.perCore ?? []).map((n) => Number(n ?? 0));

  return (
    <WidgetCard
      icon={CpuIcon}
      title={t("hostMetrics.widgets.cpuWidget.cpu")}
      trailing={<Text className="text-small text-fg-dim">{pct(percent)}</Text>}
    >
      {history && history.length > 1 ? (
        <Sparkline data={history} max={100} byState />
      ) : null}
      <Meter percent={percent} name={t("hostMetrics.widgets.cpuWidget.cpu")} />
      {perCore.length > 1 ? (
        <Sparkline
          data={perCore}
          max={100}
          height={24}
          byState
          label={t("hostMetrics.widgets.cpuWidget.perCore", {
            value: perCore.map(pct).join(", "),
          })}
        />
      ) : null}
      <Stats
        items={[
          {
            label: t("hostMetrics.widgets.cpuWidget.cores"),
            value: cpu?.cores != null ? String(cpu.cores) : null,
          },
          {
            label: t("hostMetrics.widgets.cpuWidget.load"),
            value: cpu?.load
              ? cpu.load.map((l) => Number(l).toFixed(2)).join("  ")
              : null,
          },
          {
            label: t("hostMetrics.widgets.cpuWidget.user"),
            value: cpu?.mix ? pct(cpu.mix.user) : null,
          },
          {
            label: t("hostMetrics.widgets.cpuWidget.system"),
            value: cpu?.mix ? pct(cpu.mix.system) : null,
          },
          {
            label: t("hostMetrics.widgets.cpuWidget.ioWait"),
            value: cpu?.mix ? pct(cpu.mix.iowait) : null,
          },
          {
            label: t("hostMetrics.widgets.cpuWidget.steal"),
            value: cpu?.mix && cpu.mix.steal > 0 ? pct(cpu.mix.steal) : null,
          },
        ]}
      />
    </WidgetCard>
  );
}
