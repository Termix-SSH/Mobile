import { useCallback, useMemo, useState } from "react";
import { GearIcon } from "@/ui/icons";
import { useCardTarget, usePoll } from "@/core/exec";
import type { DashboardCardProps } from "@/core/features/types";
import { CardFrame } from "@/screens/home/CardFrame";
import { Text } from "@/ui";
import { createLocalServicesBackend } from "./backend/local";
import type { HostServices } from "./backend/types";
import { t } from "@/i18n";

/** Failed services on a pinned host. */
export function ServicesCard({ host, accountId, active }: DashboardCardProps) {
  const target = useCardTarget(host, accountId, "services", active);
  const [status, setStatus] = useState<HostServices | null>(null);
  const [error, setError] = useState("");
  const backend = useMemo(
    () =>
      target.phase === "local"
        ? createLocalServicesBackend(target.runner)
        : null,
    [target],
  );

  const load = useCallback(
    async (signal: AbortSignal) => {
      if (!backend) return;
      try {
        setStatus(await backend.status(signal));
        setError("");
      } catch (e) {
        if (!signal.aborted) {
          setError(
            e instanceof Error && e.message
              ? e.message
              : t("services.servicesCard.couldNotReadServices"),
          );
        }
      }
    },
    [backend],
  );
  usePoll(load, { intervalMs: 60_000, enabled: active && !!backend });

  return (
    <CardFrame
      title={t("services.servicesCard.services")}
      icon={GearIcon}
      target={target}
      error={error}
      loading={!status && !error}
    >
      {status ? (
        status.init === "none" ? (
          <Text className="text-[11px] text-muted-foreground">
            {t("services.servicesCard.noSystemdOrOpenrc")}
          </Text>
        ) : status.failed > 0 ? (
          <Text weight="bold" className="text-sm text-destructive-text">
            {t("services.servicesCard.failed", { failed: status.failed })}
          </Text>
        ) : (
          <Text className="text-sm text-foreground">
            {t("services.servicesCard.allRunning")}
          </Text>
        )
      ) : null}
    </CardFrame>
  );
}
