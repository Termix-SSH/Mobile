import { ClockIcon } from "@/ui/icons";
import { ServerMetrics } from "@/types";
import { Text } from "@/ui";
import { WidgetCard } from "./WidgetCard";
import { t } from "@/i18n";

function formatUptime(seconds: number): string {
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const parts: string[] = [];
  if (d) parts.push(`${d}d`);
  if (h) parts.push(`${h}h`);
  if (m || parts.length === 0) parts.push(`${m}m`);
  return parts.join(" ");
}

export function UptimeWidget({ metrics }: { metrics: ServerMetrics }) {
  const uptime = metrics.uptime;
  const text =
    uptime?.formatted ||
    (uptime?.seconds != null ? formatUptime(uptime.seconds) : "-");

  return (
    <WidgetCard
      icon={ClockIcon}
      title={t("hostMetrics.widgets.uptimeWidget.uptime")}
    >
      <Text weight="strong" className="text-large">
        {text}
      </Text>
    </WidgetCard>
  );
}
