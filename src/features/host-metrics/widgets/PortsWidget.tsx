import { View } from "react-native";
import { PlugIcon } from "@/ui/icons";
import { ServerMetrics } from "@/types";
import { TableHead, Text } from "@/ui";
import { MONO_FONT } from "@/constants/fonts";
import { WidgetCard } from "./WidgetCard";
import { t } from "@/i18n";

const PORT_WIDTH = 88;

export function PortsWidget({ metrics }: { metrics: ServerMetrics }) {
  const ports = metrics.ports?.ports ?? [];

  return (
    <WidgetCard
      icon={PlugIcon}
      bodyClassName=""
      title={t("hostMetrics.widgets.portsWidget.listeningPorts")}
      trailing={
        ports.length ? (
          <Text className="text-small text-fg-dim">{ports.length}</Text>
        ) : undefined
      }
    >
      {ports.length === 0 ? (
        <Text className="p-3 text-normal text-fg-dim">
          {t("hostMetrics.widgets.portsWidget.noListeningPorts")}
        </Text>
      ) : (
        <View className="pb-2">
          <TableHead
            columns={[
              {
                id: "port",
                label: t("hostMetrics.widgets.portsWidget.port"),
                width: PORT_WIDTH,
                sorts: false,
              },
              {
                id: "process",
                label: t("hostMetrics.widgets.portsWidget.process"),
                sorts: false,
              },
            ]}
          />
          {ports.slice(0, 20).map((p, i) => (
            <View
              key={`${p.localPort}-${p.protocol}-${i}`}
              className="flex-row gap-3 px-3 py-1"
            >
              <Text
                className="text-small"
                style={{ fontFamily: MONO_FONT, width: PORT_WIDTH }}
              >
                {p.protocol}/{p.localPort}
              </Text>
              <Text
                className="flex-1 text-small text-fg-dim"
                numberOfLines={1}
                style={{ fontFamily: MONO_FONT }}
              >
                {p.process || p.pid || "-"}
                {p.localAddress ? `  ${p.localAddress}` : ""}
              </Text>
            </View>
          ))}
        </View>
      )}
    </WidgetCard>
  );
}
