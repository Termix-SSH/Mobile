import { FlameIcon } from "@/ui/icons";
import { ServerMetrics } from "@/types";
import { Meter, Text } from "@/ui";
import { WidgetCard } from "./WidgetCard";
import { t } from "@/i18n";

// Most CPUs throttle near 100 C, so the bar fills toward that.
const HOT = 100;

export function TemperatureWidget({ metrics }: { metrics: ServerMetrics }) {
  const temp = metrics.temperature;
  const sensors = [...(temp?.sensors ?? [])].sort(
    (a, b) => b.celsius - a.celsius,
  );
  if (!temp || temp.source === "none" || !sensors.length) return null;
  const highest = temp.highestCelsius ?? sensors[0].celsius;

  return (
    <WidgetCard
      icon={FlameIcon}
      title={t("hostMetrics.widgets.temperatureWidget.temperature")}
      trailing={
        <Text className="text-small text-fg-dim">{highest.toFixed(0)} °C</Text>
      }
    >
      {sensors.slice(0, 8).map((s) => (
        <Meter
          key={s.label}
          percent={(s.celsius / HOT) * 100}
          label={s.label}
          value={`${s.celsius.toFixed(0)} °C`}
        />
      ))}
    </WidgetCard>
  );
}
