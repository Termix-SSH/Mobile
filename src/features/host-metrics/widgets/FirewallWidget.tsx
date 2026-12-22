import { View } from "react-native";
import { ShieldIcon } from "@/ui/icons";
import { ServerMetrics } from "@/types";
import { Text, Badge } from "@/ui";
import { WidgetCard } from "./WidgetCard";
import { t } from "@/i18n";

export function FirewallWidget({ metrics }: { metrics: ServerMetrics }) {
  const fw = metrics.firewall;
  const status = fw?.status ?? "unknown";
  const ruleCount =
    fw?.chains?.reduce((sum, c) => sum + (c.rules?.length ?? 0), 0) ?? 0;

  return (
    <WidgetCard
      icon={ShieldIcon}
      title={t("hostMetrics.widgets.firewallWidget.firewall")}
      trailing={
        <Badge variant={status === "active" ? "ok" : "neutral"}>{status}</Badge>
      }
    >
      <View>
        {fw?.type && fw.type !== "none" ? (
          <Text className="text-normal text-fg-dim">
            {t("hostMetrics.widgets.firewallWidget.rules", {
              type: fw.type,
              ruleCount,
            })}
          </Text>
        ) : (
          <Text className="text-normal text-fg-dim">
            {t("hostMetrics.widgets.firewallWidget.noFirewallDetected")}
          </Text>
        )}
      </View>
    </WidgetCard>
  );
}
