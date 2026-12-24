import { useState } from "react";
import { useConfirm } from "@/ui";
import { toast } from "@/utils/toast";
import { t } from "@/i18n";
import type { ServiceAction, ServicesBackend } from "./backend/types";
import { toUserMessage } from "@/core/errors";
import { ExecError } from "@/core/exec";

/** Start, stop and restart, asking before a unit goes down. */
export function useUnitActions(
  backend: ServicesBackend,
  reload: () => Promise<unknown>,
) {
  const confirm = useConfirm();
  const [busy, setBusy] = useState<{
    name: string;
    action: ServiceAction;
  } | null>(null);

  const run = async (name: string, action: ServiceAction) => {
    if (action !== "start") {
      const ok = await confirm({
        title:
          action === "stop"
            ? t("services.unitDetailView.stopName", { name })
            : t("services.unitDetailView.restartName", { name }),
        description:
          action === "stop"
            ? t("services.unitDetailView.itStaysStoppedUntilIt")
            : t("services.unitDetailView.itStopsForAMoment"),
        confirmLabel:
          action === "stop"
            ? t("services.unitDetailView.stop")
            : t("services.unitDetailView.restart"),
      });
      if (!ok) return;
    }
    setBusy({ name, action });
    try {
      const state = await backend.action(name, action);
      toast.success(t("services.unitDetailView.is", { name, state }));
      await reload();
    } catch (e) {
      if (e instanceof ExecError && e.kind === "cancelled") return;
      toast.error(
        toUserMessage(
          e,
          t("services.unitDetailView.couldNot", { action, name }),
        ),
      );
    } finally {
      setBusy(null);
    }
  };

  return { busy, run };
}
