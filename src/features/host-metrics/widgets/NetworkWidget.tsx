import { View } from "react-native";
import { ArrowSwitchIcon } from "@/ui/icons";
import { ServerMetrics } from "@/types";
import { StatusDot, Text } from "@/ui";
import { WidgetCard } from "./WidgetCard";
import { t } from "@/i18n";

/** Bytes per second as a short rate, like 1.2 MB/s. */
export function formatRate(bps: number): string {
  const units = ["B/s", "KB/s", "MB/s", "GB/s"];
  let n = bps;
  let u = 0;
  while (n >= 1000 && u < units.length - 1) {
    n /= 1000;
    u++;
  }
  return `${n >= 100 || u === 0 ? n.toFixed(0) : n.toFixed(1)} ${units[u]}`;
}

export function NetworkWidget({ metrics }: { metrics: ServerMetrics }) {
  const interfaces = metrics.network?.interfaces ?? [];

  return (
    <WidgetCard
      icon={ArrowSwitchIcon}
      title={t("hostMetrics.widgets.networkWidget.network")}
    >
      {interfaces.length === 0 ? (
        <Text className="text-normal text-fg-dim">
          {t("hostMetrics.widgets.networkWidget.noInterfaces")}
        </Text>
      ) : (
        <View className="gap-2">
          {interfaces.map((iface) => {
            // The phone reads rates only, not whether the link is up.
            const up = iface.state?.toUpperCase() === "UP";
            const live = iface.rxRateBps != null || iface.txRateBps != null;
            const rx = live
              ? formatRate(iface.rxRateBps ?? 0)
              : (iface.rx ?? iface.rxBytes);
            const tx = live
              ? formatRate(iface.txRateBps ?? 0)
              : (iface.tx ?? iface.txBytes);
            return (
              <View key={iface.name} className="flex-row items-center gap-2">
                {iface.state ? (
                  <StatusDot
                    tone={up ? "ok" : "error"}
                    label={
                      up
                        ? t("hostMetrics.widgets.networkWidget.up")
                        : t("hostMetrics.widgets.networkWidget.down")
                    }
                  />
                ) : null}
                <View className="min-w-0 flex-1">
                  <Text className="text-normal" numberOfLines={1}>
                    {iface.name}
                  </Text>
                  {iface.ip ? (
                    <Text className="text-small text-fg-dim" numberOfLines={1}>
                      {iface.ip}
                    </Text>
                  ) : null}
                </View>
                {rx != null || tx != null ? (
                  <Text className="text-small text-fg-dim">
                    ↓ {rx ?? "-"} | ↑ {tx ?? "-"}
                  </Text>
                ) : null}
              </View>
            );
          })}
        </View>
      )}
    </WidgetCard>
  );
}
