import { useCallback, useState } from "react";
import { ScrollView, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import {
  CopyIcon,
  PlayIcon,
  SquareIcon,
  SyncIcon,
  TrashIcon,
} from "@/ui/icons";
import { ScreenHeader } from "@/components/Screen";
import { DockerContainer, DockerContainerAction } from "@/types";
import {
  ActionRow,
  Badge,
  Button,
  EmptyState,
  LoadingState,
  Meter,
  SectionCard,
  SettingRow,
  Surface,
  Tabs,
  Text,
} from "@/ui";
import { MONO_FONT } from "@/constants/fonts";
import { toast } from "@/utils/toast";
import { usePoll } from "@/core/exec";
import { DockerConsole } from "./DockerConsole";
import type { DockerContainerStats } from "@/types";
import type { DockerBackend } from "./backend/types";
import { t } from "@/i18n";

type DetailTab = "logs" | "stats" | "console";

function isRunning(c: DockerContainer): boolean {
  return /^up|running/i.test(c.state || c.status || "");
}
function cleanName(name: string): string {
  return name.startsWith("/") ? name.slice(1) : name;
}
const errorText = (e: unknown, fallback: string) =>
  e instanceof Error && e.message ? e.message : fallback;
/** "12.5%" as 12.5, or null. */
const percentOf = (text: string | undefined): number | null => {
  const n = parseFloat(text ?? "");
  return Number.isFinite(n) ? n : null;
};

/**
 * One container: what can be done with it, then its logs, stats and console.
 * Logs poll, stats poll every 2s while it runs, the console is a shell in it.
 */
export function ContainerDetail({
  backend,
  container,
  onBack,
  onAction,
}: {
  backend: DockerBackend;
  container: DockerContainer;
  onBack: () => void;
  /** Resolves true when the action ran. */
  onAction: (c: DockerContainer, a: DockerContainerAction) => Promise<boolean>;
}) {
  const [tab, setTab] = useState<DetailTab>("logs");
  const [busy, setBusy] = useState<DockerContainerAction | null>(null);
  const running = isRunning(container);

  const act = async (action: DockerContainerAction) => {
    setBusy(action);
    try {
      return await onAction(container, action);
    } finally {
      setBusy(null);
    }
  };

  return (
    <Surface className="flex-1">
      <ScreenHeader
        title={cleanName(container.name)}
        subtitle={container.image}
        onBack={onBack}
        headerRight={
          <Badge variant={running ? "ok" : "neutral"}>
            {running ? "running" : container.state || "stopped"}
          </Badge>
        }
      />

      <ActionRow>
        {running ? (
          <Button
            variant="normal"
            icon={<SquareIcon />}
            loading={busy === "stop"}
            disabled={!!busy}
            onPress={() => void act("stop")}
          >
            {t("docker.containerDetail.stop")}
          </Button>
        ) : (
          <Button
            icon={<PlayIcon />}
            loading={busy === "start"}
            disabled={!!busy}
            onPress={() => void act("start")}
          >
            {t("docker.containerDetail.start")}
          </Button>
        )}
        <Button
          variant="normal"
          icon={<SyncIcon />}
          loading={busy === "restart"}
          disabled={!!busy}
          onPress={() => void act("restart")}
        >
          {t("docker.containerDetail.restart")}
        </Button>
        <Button
          variant="danger"
          icon={<TrashIcon />}
          loading={busy === "remove"}
          disabled={!!busy}
          onPress={() => void act("remove").then((ok) => ok && onBack())}
        >
          {t("docker.containerDetail.remove")}
        </Button>
      </ActionRow>

      <Tabs<DetailTab>
        value={tab}
        onChange={setTab}
        options={[
          { id: "logs", label: t("docker.containerDetail.logs") },
          { id: "stats", label: t("docker.containerDetail.stats") },
          { id: "console", label: t("docker.containerDetail.console") },
        ]}
      />

      <View className="flex-1">
        {tab === "logs" ? (
          <LogsTab backend={backend} container={container} />
        ) : tab === "stats" ? (
          <StatsTab backend={backend} container={container} running={running} />
        ) : (
          <DockerConsole
            target={backend.console()}
            container={container}
            isVisible
          />
        )}
      </View>
    </Surface>
  );
}

function LogsTab({
  backend,
  container,
}: {
  backend: DockerBackend;
  container: DockerContainer;
}) {
  const [logs, setLogs] = useState<string>("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(
    async (signal: AbortSignal) => {
      try {
        const text = await backend.logs(container.id, 300, signal);
        setLogs(text || t("docker.containerDetail.noOutput"));
      } catch (e) {
        if (!signal.aborted)
          setLogs(errorText(e, t("docker.containerDetail.failedToLoadLogs")));
      } finally {
        setLoading(false);
      }
    },
    [backend, container.id],
  );

  usePoll(load, { intervalMs: 4000 });

  const copy = async () => {
    await Clipboard.setStringAsync(logs);
    toast.success(t("docker.containerDetail.logsCopied"));
  };

  if (loading) return <LoadingState className="flex-1" />;

  return (
    <View className="flex-1">
      <ActionRow>
        <Button variant="ghost" icon={<CopyIcon />} onPress={() => void copy()}>
          {t("docker.containerDetail.copy")}
        </Button>
      </ActionRow>
      <ScrollView contentContainerClassName="p-3">
        <Text
          selectable
          className="text-small text-fg-dim"
          style={{ fontFamily: MONO_FONT }}
        >
          {logs}
        </Text>
      </ScrollView>
    </View>
  );
}

function StatsTab({
  backend,
  container,
  running,
}: {
  backend: DockerBackend;
  container: DockerContainer;
  running: boolean;
}) {
  const [stats, setStats] = useState<DockerContainerStats | null>(null);
  const [error, setError] = useState<string>("");

  const load = useCallback(
    async (signal: AbortSignal) => {
      if (!running) return;
      try {
        setStats(await backend.stats(container.id, signal));
        setError("");
      } catch (e) {
        if (!signal.aborted)
          setError(errorText(e, t("docker.containerDetail.failedToLoadStats")));
      }
    },
    [backend, container.id, running],
  );

  usePoll(load, { intervalMs: 2000, enabled: running });

  if (!running) {
    return (
      <EmptyState
        className="flex-1"
        title={t("docker.containerDetail.containerIsNotRunningNo")}
      />
    );
  }
  if (error) return <EmptyState className="flex-1" title={error} />;
  if (!stats) return <LoadingState className="flex-1" />;

  return (
    <ScrollView contentContainerClassName="gap-3 p-3">
      <SectionCard title={container.name} bodyClassName="gap-3 p-3">
        <Meter
          label={t("docker.containerDetail.cpu")}
          percent={percentOf(stats.cpu)}
          value={stats.cpu}
        />
        <Meter
          label={t("docker.containerDetail.memory")}
          percent={percentOf(stats.memoryPercent)}
          value={`${stats.memoryUsed} / ${stats.memoryLimit}`}
        />
      </SectionCard>
      <SectionCard title={t("docker.containerDetail.io")} bodyClassName="px-3">
        <SettingRow label={t("docker.containerDetail.networkIO")}>
          <Text className="text-normal">{`↓ ${stats.netInput}   ↑ ${stats.netOutput}`}</Text>
        </SettingRow>
        <SettingRow label={t("docker.containerDetail.blockIO")}>
          <Text className="text-normal">{`R ${stats.blockRead}   W ${stats.blockWrite}`}</Text>
        </SettingRow>
        <SettingRow label={t("docker.containerDetail.pids")} last>
          <Text className="text-normal">{stats.pids}</Text>
        </SettingRow>
      </SectionCard>
    </ScrollView>
  );
}
