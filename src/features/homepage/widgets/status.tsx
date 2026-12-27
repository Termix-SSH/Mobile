import { View } from "react-native";
import { Dot } from "@/screens/home/HomeCard";
import { useHomeData } from "@/screens/home/HomeData";
import type { SSHHost } from "@/types";
import { ListRow, Text, Tile } from "@/ui";
import {
  bool,
  Empty,
  list,
  num,
  PingDot,
  str,
  usePings,
  type WidgetProps,
} from "./shared";
import { t } from "@/i18n";

export function PingStatusWidget(props: WidgetProps) {
  const urls = list<{ label?: unknown; url?: unknown }>(
    props.item.config.urls,
  ).filter((u) => typeof u.url === "string");
  const pings = usePings(
    props.client,
    urls.map((u) => str(u.url)),
    props,
  );
  const latency = bool(props.item.config.showLatency, true);
  if (urls.length === 0)
    return <Empty>{t("homepage.widgets.status.noUrlsYet")}</Empty>;
  return (
    <View>
      {urls.map((u, index) => {
        const url = str(u.url);
        const result = pings[url];
        return (
          <ListRow
            key={`${url}:${index}`}
            title={str(u.label) || url}
            icon={<PingDot result={result} />}
            trailing={
              latency && result ? (
                <Text className="text-small text-fg-dim">
                  {result.ok
                    ? `${result.latencyMs} ms`
                    : t("homepage.widgets.status.down")}
                </Text>
              ) : undefined
            }
          />
        );
      })}
    </View>
  );
}

/** App hosts for the server host ids a widget saved, in that order. */
export function hostsFor(ids: unknown[], hosts: SSHHost[]): SSHHost[] {
  return ids.flatMap((id) => {
    if (typeof id !== "number") return [];
    const host = hosts.find((h) => (h.serverId ?? h.id) === id);
    return host ? [host] : [];
  });
}

function HostRows({ hosts }: { hosts: SSHHost[] }) {
  const { statuses, openHost, showHostMenu } = useHomeData();
  if (hosts.length === 0)
    return <Empty>{t("homepage.widgets.status.noHostsPicked")}</Empty>;
  return (
    <View>
      {hosts.map((host) => (
        <ListRow
          key={host.id}
          title={host.name || host.ip}
          icon={<Dot state={statuses[host.id] ?? "unknown"} />}
          meta={`${host.username ? `${host.username}@` : ""}${host.ip}`}
          onPress={() => openHost(host)}
          onLongPress={() => showHostMenu(host)}
        />
      ))}
    </View>
  );
}

export function HostStatusWidget({ item }: WidgetProps) {
  const { hosts } = useHomeData();
  return <HostRows hosts={hostsFor([item.config.hostId], hosts)} />;
}

export function QuickConnectWidget({ item }: WidgetProps) {
  const { hosts } = useHomeData();
  const ids = Array.isArray(item.config.hostIds) ? item.config.hostIds : [];
  return <HostRows hosts={hostsFor(ids, hosts)} />;
}

export function HostGridWidget({ item }: WidgetProps) {
  const { hosts, statuses, openHost, showHostMenu } = useHomeData();
  const ids = Array.isArray(item.config.hostIds) ? item.config.hostIds : [];
  const picked = hostsFor(ids, hosts);
  const showIp = bool(item.config.showIp, true);
  if (picked.length === 0)
    return <Empty>{t("homepage.widgets.status.noHostsPicked")}</Empty>;
  const cols = Math.min(Math.max(num(item.config.columns, 3), 2), 3);
  const width = `${100 / cols}%` as const;
  return (
    <View className="flex-row flex-wrap p-1">
      {picked.map((host) => (
        <View key={host.id} style={{ width }}>
          <Tile
            start
            label={host.name || host.ip}
            note={showIp ? host.ip : undefined}
            lead={<Dot state={statuses[host.id] ?? "unknown"} />}
            onPress={() => openHost(host)}
            onLongPress={() => showHostMenu(host)}
          />
        </View>
      ))}
    </View>
  );
}
