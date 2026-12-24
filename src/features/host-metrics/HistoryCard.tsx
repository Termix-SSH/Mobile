import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { HistoryIcon } from "@/ui/icons";
import type { MetricPoint } from "@/core/data/types";
import { usePoll } from "@/core/exec";
import { Segmented, Sparkline, Text } from "@/ui";
import { WidgetCard } from "./widgets/WidgetCard";
import { t } from "@/i18n";

export type HistoryRange = "1h" | "6h" | "24h" | "7d";

const BARS = 60;

/** Averages points into `bars` even time slices; empty slices are skipped. */
export function bucket(
  points: MetricPoint[],
  key: "cpu" | "mem" | "disk",
  bars = BARS,
): number[] {
  const values = points.filter((p) => p[key] !== null);
  if (values.length <= bars) return values.map((p) => p[key] as number);
  const first = values[0].ts;
  const span = Math.max(1, values[values.length - 1].ts - first);
  const sums = new Array<number>(bars).fill(0);
  const counts = new Array<number>(bars).fill(0);
  for (const p of values) {
    const i = Math.min(bars - 1, Math.floor(((p.ts - first) / span) * bars));
    sums[i] += p[key] as number;
    counts[i]++;
  }
  return sums.flatMap((sum, i) => (counts[i] ? [sum / counts[i]] : []));
}

export function summary(values: number[]): string {
  if (!values.length) return t("hostMetrics.historyCard.noDataYet");
  const avg = values.reduce((a, b) => a + b, 0) / values.length;
  return `avg ${avg.toFixed(0)}% | max ${Math.max(...values).toFixed(0)}%`;
}

const SERIES = [
  { key: "cpu", label: t("hostMetrics.historyCard.cpu") },
  { key: "mem", label: t("hostMetrics.historyCard.memory") },
  { key: "disk", label: t("hostMetrics.historyCard.disk") },
] as const;

function Poller({ run }: { run: (signal: AbortSignal) => Promise<void> }) {
  usePoll(run, { intervalMs: 60_000 });
  return null;
}

/** CPU, memory and disk over time, from what was saved. */
export function HistoryCard({
  load,
}: {
  load: (range: HistoryRange) => Promise<MetricPoint[]>;
}) {
  const [range, setRange] = useState<HistoryRange>("1h");
  const [points, setPoints] = useState<MetricPoint[] | null>(null);

  const refresh = useCallback(
    async (signal: AbortSignal) => {
      const found = await load(range).catch(() => []);
      // Another range may have been picked meanwhile.
      if (!signal.aborted) setPoints(found);
    },
    [load, range],
  );

  useEffect(() => setPoints(null), [range]);

  return (
    <WidgetCard icon={HistoryIcon} title={t("hostMetrics.historyCard.history")}>
      {/* Keyed by range so a new range loads at once and polls from there. */}
      <Poller key={range} run={refresh} />
      <Segmented<HistoryRange>
        value={range}
        onChange={setRange}
        accessibilityLabel={t("hostMetrics.historyCard.history")}
        options={[
          { value: "1h", label: "1h" },
          { value: "6h", label: "6h" },
          { value: "24h", label: "24h" },
          { value: "7d", label: "7d" },
        ]}
      />
      <View className="gap-3">
        {SERIES.map((s) => {
          const values = points ? bucket(points, s.key) : [];
          return (
            <View key={s.key} className="gap-1">
              <View className="flex-row justify-between">
                <Text className="text-small text-fg-dim">{s.label}</Text>
                <Text className="text-small text-fg-dim">
                  {points
                    ? summary(values)
                    : t("hostMetrics.historyCard.loading")}
                </Text>
              </View>
              <Sparkline data={values} max={100} height={32} />
            </View>
          );
        })}
      </View>
    </WidgetCard>
  );
}
