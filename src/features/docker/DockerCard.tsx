import { useCallback, useMemo, useState } from "react";
import { View } from "react-native";
import { ContainerIcon } from "@/ui/icons";
import type { ContainerCounts } from "@termix-ssh/plugin-sdk/host-scripts";
import { useClient } from "@/core/accounts";
import { useCardTarget, usePoll } from "@/core/exec";
import type { DashboardCardProps } from "@/core/features/types";
import { CardFrame } from "@/screens/home/CardFrame";
import { Stat } from "@/screens/home/HomeCard";
import { Text } from "@/ui";
import { createLocalDockerBackend } from "./backend/local";
import { t } from "@/i18n";

const errorText = (e: unknown) =>
  e instanceof Error && e.message
    ? e.message
    : t("docker.dockerCard.dockerDidNotAnswer");

/** Running, stopped and unhealthy containers on a pinned host. */
export function DockerCard({ host, accountId, active }: DashboardCardProps) {
  const target = useCardTarget(host, accountId, "docker", active);
  const client = useClient(accountId);
  const [counts, setCounts] = useState<ContainerCounts | null>(null);
  const [error, setError] = useState("");
  const local = useMemo(
    () =>
      target.phase === "local"
        ? createLocalDockerBackend(target.runner, {
            prefer:
              host.pluginSettings?.docker?.containerRuntime === "podman"
                ? "podman"
                : "docker",
          })
        : null,
    [target, host],
  );

  const load = useCallback(
    async (signal: AbortSignal) => {
      try {
        if (local) {
          setCounts(await local.counts(signal));
        } else if (target.phase === "relay" && client) {
          // The server caches this a minute and checks a few hosts at a time.
          const all = await client.api.docker.getDockerSummary();
          const mine = all.find((s) => s.hostId === target.host.id);
          if (mine?.error) throw new Error(mine.error);
          setCounts(mine ?? null);
        } else return;
        setError("");
      } catch (e) {
        if (!signal.aborted) setError(errorText(e));
      }
    },
    [local, target, client],
  );
  usePoll(load, {
    intervalMs: 30_000,
    enabled: active && (target.phase === "local" || target.phase === "relay"),
  });

  return (
    <CardFrame
      title={t("docker.dockerCard.docker")}
      icon={ContainerIcon}
      target={target}
      error={error}
      loading={!counts && !error}
    >
      {counts ? (
        <View className="flex-row gap-3">
          <Stat
            label={t("docker.dockerCard.running")}
            value={String(counts.running)}
          />
          <Stat
            label={t("docker.dockerCard.stopped")}
            value={String(counts.stopped)}
          />
          {counts.unhealthy ? (
            <Stat
              label={t("docker.dockerCard.unhealthy")}
              value={String(counts.unhealthy)}
              tone="bad"
            />
          ) : null}
        </View>
      ) : (
        <Text className="text-small text-fg-dim">
          {t("docker.dockerCard.noContainers")}
        </Text>
      )}
    </CardFrame>
  );
}
