import { useState } from "react";
import { View } from "react-native";
import { PulseIcon } from "@/ui/icons";
import { ServerMetrics } from "@/types";
import { TableHead, Text } from "@/ui";
import { MONO_FONT } from "@/constants/fonts";
import { WidgetCard } from "./WidgetCard";
import { t } from "@/i18n";

type SortKey = "cpu" | "mem";

const NUMBER_WIDTH = 56;

export function ProcessesWidget({ metrics }: { metrics: ServerMetrics }) {
  const [sort, setSort] = useState<SortKey>("cpu");
  const proc = metrics.processes;
  const top = [...(proc?.top ?? [])]
    .sort((a, b) => b[sort] - a[sort])
    .slice(0, 8);

  return (
    <WidgetCard
      icon={PulseIcon}
      bodyClassName=""
      title={t("hostMetrics.widgets.processesWidget.processes")}
      trailing={
        proc?.total != null ? (
          <Text className="text-small text-fg-dim">
            {t("hostMetrics.widgets.processesWidget.running", {
              value: proc.running ?? 0,
              total: proc.total,
            })}
          </Text>
        ) : undefined
      }
    >
      {top.length === 0 ? (
        <Text className="p-3 text-normal text-fg-dim">
          {t("hostMetrics.widgets.processesWidget.noProcessData")}
        </Text>
      ) : (
        <View className="pb-2">
          <TableHead<SortKey | "command">
            sort={{ by: sort, order: "desc" }}
            onSort={(id) => {
              if (id !== "command") setSort(id);
            }}
            columns={[
              {
                id: "cpu",
                label: t("hostMetrics.widgets.processesWidget.cpu"),
                width: NUMBER_WIDTH,
              },
              {
                id: "mem",
                label: t("hostMetrics.widgets.processesWidget.mem"),
                width: NUMBER_WIDTH,
              },
              {
                id: "command",
                label: t("hostMetrics.widgets.processesWidget.command"),
                sorts: false,
              },
            ]}
          />
          {top.map((p, i) => (
            <View key={`${p.pid}-${i}`} className="flex-row gap-3 px-3 py-1">
              <Text
                className="text-small"
                style={{ fontFamily: MONO_FONT, width: NUMBER_WIDTH }}
              >
                {p.cpu.toFixed(1)}
              </Text>
              <Text
                className="text-small"
                style={{ fontFamily: MONO_FONT, width: NUMBER_WIDTH }}
              >
                {p.mem.toFixed(1)}
              </Text>
              <Text
                className="flex-1 text-small text-fg-dim"
                numberOfLines={1}
                style={{ fontFamily: MONO_FONT }}
              >
                {p.command}
              </Text>
            </View>
          ))}
        </View>
      )}
    </WidgetCard>
  );
}
