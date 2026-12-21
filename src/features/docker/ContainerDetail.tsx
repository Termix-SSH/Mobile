import { useCallback, useState } from "react";
import { ScreenHeader } from "@/components/Screen";
import { View, ScrollView, Pressable } from "react-native";
import { Spinner } from "@/ui/Spinner";
import * as Clipboard from "expo-clipboard";
import {
  CopyIcon,
  PlayIcon,
  SquareIcon,
  SyncIcon,
  TrashIcon,
} from "@/ui/icons";
import { DockerContainer, DockerContainerAction } from "@/types";
import { Text, Badge, Tabs } from "@/ui";
import { useThemeColor } from "@/contexts/ThemeContext";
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

/**
 * Full-frame container detail: header with quick actions + a Logs / Stats /
 * Console tab strip. Logs poll; Stats poll (every 2s while running); Console is
 * an interactive shell in the container.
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
  const color = useThemeColor();
  const [tab, setTab] = useState<DetailTab>("logs");
  const running = isRunning(container);

  return (
    <View className="flex-1 bg-background">
      <ScreenHeader
        title={cleanName(container.name)}
        subtitle={container.image}
        onBack={onBack}
        headerRight={
          <Badge variant={running ? "success" : "muted"}>
            {running ? "running" : container.state || "stopped"}
          </Badge>
        }
      />

      {/* Quick actions */}
      <View className="flex-row gap-1.5 border-b border-border px-3 py-2">
        {running ? (
          <ActionChip
            icon={<SquareIcon size={13} color={color("foreground")} />}
            label={t("docker.containerDetail.stop")}
            onPress={() => onAction(container, "stop")}
          />
        ) : (
          <ActionChip
            icon={<PlayIcon size={13} color={color("accent-brand")} />}
            label={t("docker.containerDetail.start")}
            accent
            onPress={() => onAction(container, "start")}
          />
        )}
        <ActionChip
          icon={<SyncIcon size={13} color={color("foreground")} />}
          label={t("docker.containerDetail.restart")}
          onPress={() => onAction(container, "restart")}
        />
        <ActionChip
          icon={<TrashIcon size={13} color={color("destructive")} />}
          label={t("docker.containerDetail.remove")}
          destructive
          onPress={() => {
            void onAction(container, "remove").then((ok) => ok && onBack());
          }}
        />
      </View>

      <Tabs<DetailTab>
        value={tab}
        onChange={setTab}
        options={[
          { id: "logs", label: t("docker.containerDetail.logs") },
          { id: "stats", label: t("docker.containerDetail.stats") },
          { id: "console", label: t("docker.containerDetail.console") },
        ]}
      />

      {/* Tab content */}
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
    </View>
  );
}

function ActionChip({
  icon,
  label,
  onPress,
  accent,
  destructive,
}: {
  icon: React.ReactNode;
  label: string;
  onPress: () => void;
  accent?: boolean;
  destructive?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      className={`flex-row items-center gap-1 border px-2.5 py-1.5 active:opacity-80 ${
        accent
          ? "border-accent-brand/40 bg-accent-brand/10"
          : destructive
            ? "border-destructive/40"
            : "border-border"
      }`}
    >
      {icon}
      <Text
        className={`text-[11px] ${accent ? "text-accent-text" : destructive ? "text-destructive-text" : "text-muted-foreground"}`}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function LogsTab({
  backend,
  container,
}: {
  backend: DockerBackend;
  container: DockerContainer;
}) {
  const color = useThemeColor();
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

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center">
        <Spinner color={color("accent-brand")} />
      </View>
    );
  }

  return (
    <View className="flex-1">
      <View className="flex-row justify-end border-b border-border px-3 py-1.5">
        <Pressable
          onPress={copy}
          hitSlop={6}
          className="flex-row items-center gap-1"
        >
          <CopyIcon size={13} color={color("muted-foreground")} />
          <Text className="text-[11px] text-muted-foreground">
            {t("docker.containerDetail.copy")}
          </Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={{ padding: 12 }}>
        <Text
          className="text-[11px] text-muted-foreground"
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
  const color = useThemeColor();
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
      <View className="flex-1 items-center justify-center px-8">
        <Text className="text-center text-sm text-muted-foreground">
          {t("docker.containerDetail.containerIsNotRunningNo")}
        </Text>
      </View>
    );
  }

  if (error) {
    return (
      <View className="flex-1 items-center justify-center px-8">
        <Text className="text-center text-sm text-destructive-text">
          {error}
        </Text>
      </View>
    );
  }

  if (!stats) {
    return (
      <View className="flex-1 items-center justify-center">
        <Spinner color={color("accent-brand")} />
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 12, gap: 10 }}>
      <StatCard label={t("docker.containerDetail.cpu")} value={stats.cpu} />
      <StatCard
        label={t("docker.containerDetail.memory")}
        value={`${stats.memoryUsed} / ${stats.memoryLimit}`}
        sub={stats.memoryPercent}
      />
      <StatCard
        label={t("docker.containerDetail.networkIO")}
        value={`↓ ${stats.netInput}   ↑ ${stats.netOutput}`}
      />
      <StatCard
        label={t("docker.containerDetail.blockIO")}
        value={`R ${stats.blockRead}   W ${stats.blockWrite}`}
      />
      <StatCard label={t("docker.containerDetail.pids")} value={stats.pids} />
    </ScrollView>
  );
}

function StatCard({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <View className="border border-border bg-card px-3 py-3">
      <Text className="text-[10px] uppercase tracking-[1px] text-muted-foreground">
        {label}
      </Text>
      <Text weight="bold" className="mt-0.5 text-base text-foreground">
        {value}
      </Text>
      {sub ? (
        <Text className="mt-0.5 text-[11px] text-muted-foreground">{sub}</Text>
      ) : null}
    </View>
  );
}
