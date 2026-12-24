import { useCallback, useEffect, useState } from "react";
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
  DetailRow,
  EmptyState,
  LoadingState,
  Meter,
  SectionCard,
  Surface,
  Tabs,
  Text,
} from "@/ui";
import { useRowBox } from "@/ui/row";
import { MONO_FONT } from "@/constants/fonts";
import { toast } from "@/utils/toast";
import { usePoll } from "@/core/exec";
import { cleanName, isRunning, stateLabel } from "./container";
import { DockerConsole } from "./DockerConsole";
import type { DockerContainerStats } from "@/types";
import type { DockerBackend } from "./backend/types";
import { containerFacts, type ContainerFacts, type Fact } from "./details";
import { t } from "@/i18n";

type DetailTab = "logs" | "stats" | "console" | "details";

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
        status={
          <Badge variant={running ? "ok" : "neutral"}>
            {stateLabel(container)}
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
          { id: "details", label: t("docker.containerDetail.details") },
        ]}
      />

      <View className="flex-1">
        {tab === "logs" ? (
          <LogsTab backend={backend} container={container} />
        ) : tab === "stats" ? (
          <StatsTab backend={backend} container={container} running={running} />
        ) : tab === "details" ? (
          <DetailsTab
            key={container.state}
            backend={backend}
            container={container}
          />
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
      <SectionCard title={t("docker.containerDetail.io")}>
        <DetailRow
          label={t("docker.containerDetail.networkIO")}
          value={`↓ ${stats.netInput}   ↑ ${stats.netOutput}`}
        />
        <DetailRow
          label={t("docker.containerDetail.blockIO")}
          value={`R ${stats.blockRead}   W ${stats.blockWrite}`}
        />
        <DetailRow
          label={t("docker.containerDetail.pids")}
          value={String(stats.pids)}
          last
        />
      </SectionCard>
    </ScrollView>
  );
}

/** A name with its value under it, for paths and labels too long for one line. */
function LongRow({ label, value, last }: Fact & { last: boolean }) {
  const box = useRowBox(last);
  return (
    <View className={box}>
      <Text selectable className="text-small text-fg-dim">
        {label}
      </Text>
      <Text selectable className="text-small" style={{ fontFamily: MONO_FONT }}>
        {value || "-"}
      </Text>
    </View>
  );
}

function DetailsTab({
  backend,
  container,
}: {
  backend: DockerBackend;
  container: DockerContainer;
}) {
  const [facts, setFacts] = useState<ContainerFacts | null>(null);
  const [error, setError] = useState("");
  const [showEnv, setShowEnv] = useState(false);

  useEffect(() => {
    let cancelled = false;
    backend
      .details(container.id)
      .then((found) => {
        if (!cancelled) setFacts(containerFacts(found));
      })
      .catch((e) => {
        if (!cancelled)
          setError(
            errorText(e, t("docker.containerDetail.failedToLoadDetails")),
          );
      });
    return () => {
      cancelled = true;
    };
  }, [backend, container.id]);

  if (error) return <EmptyState className="flex-1" title={error} />;
  if (!facts) return <LoadingState className="flex-1" />;

  const card = (
    title: string,
    rows: Fact[],
    long: boolean,
    actions?: React.ReactNode,
  ) =>
    rows.length > 0 ? (
      <SectionCard title={title} actions={actions}>
        {rows.map((row, i) =>
          long ? (
            <LongRow key={i} {...row} last={i === rows.length - 1} />
          ) : (
            <DetailRow key={i} {...row} last={i === rows.length - 1} />
          ),
        )}
      </SectionCard>
    ) : null;

  return (
    <ScrollView contentContainerClassName="gap-3 p-3">
      {card(t("docker.containerDetail.container"), facts.general, false)}
      {card(t("docker.containerDetail.ports"), facts.ports, false)}
      {card(t("docker.containerDetail.volumes"), facts.volumes, true)}
      {card(t("docker.containerDetail.networks"), facts.networks, false)}
      {card(
        t("docker.containerDetail.environment"),
        showEnv
          ? facts.env
          : facts.env.map((row) => ({ ...row, value: "••••••••" })),
        true,
        <Button variant="ghost" onPress={() => setShowEnv(!showEnv)}>
          {showEnv
            ? t("docker.containerDetail.hideValues")
            : t("docker.containerDetail.showValues")}
        </Button>,
      )}
      {card(t("docker.containerDetail.labels"), facts.labels, true)}
    </ScrollView>
  );
}
