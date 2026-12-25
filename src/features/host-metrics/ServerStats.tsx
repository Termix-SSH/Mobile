import {
  forwardRef,
  useImperativeHandle,
  useEffect,
  useState,
  useRef,
  useCallback,
} from "react";
import { ScrollView, RefreshControl } from "react-native";
import { ZapIcon } from "@/ui/icons";
import { ServerMetrics, SSHHost } from "@/types";
import { ActionRow, Button, CardGrid } from "@/ui";
import { useBottomInset } from "@/ui/bottom-inset";
import { SPACE } from "@/constants/tokens";
import { useWindowInfo } from "@/utils/window-class";
import { useThemeColor } from "@/contexts/ThemeContext";
import { toast } from "@/utils/toast";
import { SessionFrame, ExecGate } from "@/screens/sessions/shared";
import {
  StatsConfig,
  WidgetType,
  DEFAULT_STATS_CONFIG,
} from "@/constants/stats-config";
import {
  CpuWidget,
  MemoryWidget,
  DiskWidget,
  NetworkWidget,
  UptimeWidget,
  SystemWidget,
  ProcessesWidget,
  PortsWidget,
  FirewallWidget,
  LoginStatsWidget,
  TemperatureWidget,
  GpuWidget,
} from "./widgets";
import { useClient } from "@/core/accounts";
import { useSessionAccountId } from "@/core/accounts/session";
import type { AccountClient } from "@/core/api/AccountClient";
import { useSessionRepositories } from "@/core/data/hooks";
import { rememberHostOs } from "@/core/hosts/host-os";

import { useExecTarget, usePoll, type ExecRunner } from "@/core/exec";
import { createLocalMetrics } from "./backend/local";
import { HistoryCard, type HistoryRange } from "./HistoryCard";
import { useRelayMetrics, type MetricsFeed } from "./relay-metrics";
import { deviceWord } from "@/utils/device-word";
import { t } from "@/i18n";
import { toUserMessage } from "@/core/errors";

interface ServerStatsProps {
  host: SSHHost;
  isVisible: boolean;
  title?: string;
  onClose?: () => void;
}

export interface ServerStatsHandle {
  refresh: () => void;
}

const HISTORY_LEN = 20;
/** Widgets the phone can fill by itself. The rest need the server's collectors. */
export const LOCAL_WIDGETS: WidgetType[] = [
  "cpu",
  "memory",
  "disk",
  "network",
  "uptime",
  "processes",
  "system",
];

export function parseConfig(raw?: string): StatsConfig {
  try {
    return raw
      ? { ...DEFAULT_STATS_CONFIG, ...JSON.parse(raw) }
      : DEFAULT_STATS_CONFIG;
  } catch {
    return DEFAULT_STATS_CONFIG;
  }
}

/** Host metrics: sampled by the phone over SSH, or read from the server's plugin. */
export const ServerStats = forwardRef<ServerStatsHandle, ServerStatsProps>(
  ({ host, isVisible, onClose }, ref) => {
    const { target, retry, switchOrigin } = useExecTarget(
      host,
      "stats",
      isVisible,
    );
    const refreshRef = useRef<() => void>(() => {});
    useImperativeHandle(ref, () => ({ refresh: () => refreshRef.current() }));
    if (!isVisible) return null;
    return (
      <ExecGate
        target={target}
        onRetry={() => void retry()}
        onSwitch={switchOrigin}
        onClose={onClose}
        local={(runner) => (
          <LocalStats host={host} runner={runner} refreshRef={refreshRef} />
        )}
        relay={(serverHost) => (
          <RelayStats
            host={serverHost}
            listId={host.id}
            refreshRef={refreshRef}
          />
        )}
      />
    );
  },
);
ServerStats.displayName = "ServerStats";

const RANGE_MS: Record<HistoryRange, number> = {
  "1h": 3600_000,
  "6h": 6 * 3600_000,
  "24h": 24 * 3600_000,
  "7d": 7 * 24 * 3600_000,
};

function LocalStats({
  host,
  runner,
  refreshRef,
}: {
  host: SSHHost;
  runner: ExecRunner;
  refreshRef: React.MutableRefObject<() => void>;
}) {
  const repos = useSessionRepositories();
  const config = parseConfig(host.statsConfig);
  const [source] = useState(() =>
    createLocalMetrics(runner, {
      excludedMounts: host.pluginSettings?.["host-metrics"]?.excludedMounts as
        string[] | undefined,
    }),
  );
  const [metrics, setMetrics] = useState<ServerMetrics | null>(null);
  const [error, setError] = useState("");

  const sample = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const next = await source.sample(signal);
        setMetrics(next.metrics);
        setError("");
        repos.metricSamples.append(host, next.point).catch(() => {});
      } catch (e) {
        if (signal?.aborted) return;
        setError(
          toUserMessage(
            e,
            t("hostMetrics.serverStats.couldNotReadMetricsFrom"),
          ),
        );
      }
    },
    [source, repos, host],
  );
  refreshRef.current = () => void sample();
  useRememberOs(host.id, metrics?.system?.os);

  const interval = Math.max(3, Number(config.metricsInterval) || 5) * 1000;
  usePoll(sample, { intervalMs: interval });

  const feed: MetricsFeed = {
    metrics,
    status: metrics ? "ready" : error ? "error" : "loading",
    error,
    refresh: () => sample(),
    retry: () => void sample(),
    history: (range) =>
      repos.metricSamples.range(host, Date.now() - RANGE_MS[range]),
  };
  return (
    <MetricsView
      host={host}
      feed={feed}
      widgets={config.enabledWidgets.filter((w) => LOCAL_WIDGETS.includes(w))}
      subtitle={t("hostMetrics.serverStats.hostMetricsThis", { deviceWord })}
    />
  );
}

/** Saves the reported OS for the logo on the host's row. */
function useRememberOs(hostId: number, os: string | null | undefined) {
  const accountId = useSessionAccountId();
  useEffect(() => {
    if (accountId) void rememberHostOs(accountId, hostId, os);
  }, [accountId, hostId, os]);
}

function RelayStats({
  host,
  listId,
  refreshRef,
}: {
  host: SSHHost;
  /** The host's id in this app's list, which the server may not share. */
  listId: number;
  refreshRef: React.MutableRefObject<() => void>;
}) {
  const client = useClient(useSessionAccountId());
  const config = parseConfig(host.statsConfig);
  const feed = useRelayMetrics(client, host.id);
  useRememberOs(listId, feed.metrics?.system?.os);
  refreshRef.current = () => void feed.refresh();
  return (
    <MetricsView
      host={host}
      feed={feed}
      widgets={config.enabledWidgets}
      subtitle={t("hostMetrics.serverStats.hostMetrics")}
      client={client}
    />
  );
}

function MetricsView({
  host,
  feed,
  widgets,
  subtitle,
  client,
}: {
  host: SSHHost;
  feed: MetricsFeed;
  widgets: WidgetType[];
  subtitle: string;
  /** Quick actions run snippets on the server, so only relay views pass it. */
  client?: AccountClient | null;
}) {
  const color = useThemeColor();
  const bottom = useBottomInset();
  const { isWide } = useWindowInfo();
  const [refreshing, setRefreshing] = useState(false);
  // Sparkline history for cpu, memory and disk.
  const historyRef = useRef({
    cpu: [] as number[],
    memory: [] as number[],
    disk: [] as number[],
    last: "",
  });
  const metrics = feed.metrics;
  if (metrics && metrics.lastChecked !== historyRef.current.last) {
    const h = historyRef.current;
    const add = (arr: number[], v: number | null | undefined) => {
      arr.push(v ?? 0);
      if (arr.length > HISTORY_LEN) arr.shift();
    };
    add(h.cpu, metrics.cpu?.percent);
    add(h.memory, metrics.memory?.percent);
    add(h.disk, metrics.disk?.percent);
    h.last = metrics.lastChecked;
  }

  const runQuickAction = useCallback(
    async (snippetId: number, name: string) => {
      if (!client) return;
      try {
        await client.api.snippets.executeSnippet(snippetId, host.id);
        toast.success(t("hostMetrics.serverStats.ran", { name }));
      } catch (e) {
        toast.error(
          toUserMessage(e, t("hostMetrics.serverStats.failedToRun", { name })),
        );
      }
    },
    [client, host.id],
  );

  const has = (w: WidgetType) => widgets.includes(w);
  const h = historyRef.current;
  const quickActions = client ? host.quickActions : undefined;

  return (
    <SessionFrame
      title={host.name}
      subtitle={subtitle}
      status={feed.status}
      loadingLabel={t("hostMetrics.serverStats.loadingMetrics")}
      errorMessage={feed.error}
      onRetry={feed.status === "error" ? feed.retry : undefined}
      toolbar={
        feed.status === "ready" && quickActions?.length ? (
          <ActionRow>
            {quickActions.map((qa, i) => (
              <Button
                key={qa.snippetId}
                variant={i === 0 ? "primary" : "normal"}
                icon={<ZapIcon />}
                onPress={() => void runQuickAction(qa.snippetId, qa.name)}
              >
                {qa.name}
              </Button>
            ))}
          </ActionRow>
        ) : undefined
      }
    >
      <ScrollView
        className="flex-1"
        contentContainerClassName="p-3"
        contentContainerStyle={{ paddingBottom: bottom + SPACE[3] }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={color("fg-dim")}
            colors={[color("fg-dim")]}
            onRefresh={async () => {
              setRefreshing(true);
              await feed.refresh();
              setRefreshing(false);
            }}
          />
        }
      >
        {metrics ? (
          <CardGrid columns={isWide ? 2 : 1}>
            {has("cpu") ? (
              <CpuWidget metrics={metrics} history={h.cpu} />
            ) : null}
            {has("memory") ? (
              <MemoryWidget metrics={metrics} history={h.memory} />
            ) : null}
            {has("disk") ? (
              <DiskWidget metrics={metrics} history={h.disk} />
            ) : null}
            {has("temperature") ? (
              <TemperatureWidget metrics={metrics} />
            ) : null}
            {has("gpu") ? <GpuWidget metrics={metrics} /> : null}
            <HistoryCard load={feed.history} />
            {has("network") ? <NetworkWidget metrics={metrics} /> : null}
            {has("uptime") ? <UptimeWidget metrics={metrics} /> : null}
            {has("processes") ? <ProcessesWidget metrics={metrics} /> : null}
            {has("ports") ? <PortsWidget metrics={metrics} /> : null}
            {has("login_stats") ? <LoginStatsWidget metrics={metrics} /> : null}
            {has("firewall") ? <FirewallWidget metrics={metrics} /> : null}
            {has("system") ? <SystemWidget metrics={metrics} /> : null}
          </CardGrid>
        ) : null}
      </ScrollView>
    </SessionFrame>
  );
}
