import { useCallback, useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { ShieldCheckIcon } from "@/ui/icons";
import { useClient } from "@/core/accounts";
import { usePoll } from "@/core/exec";
import type { HomeCardProps } from "@/core/features/types";
import { HomeCard } from "@/screens/home/HomeCard";
import { Button, Pane, Text } from "@/ui";
import { toast } from "@/utils/toast";
import { decide, listApprovals, type Approval } from "./api";
import { t } from "@/i18n";
import { toUserMessage } from "@/core/errors";

const SHOWN = 3;
const POLL_MS = 30_000;

/** Actions waiting for a yes, answered right from Home. */
export function ApprovalsCard({
  accountId,
  active,
  refreshKey,
}: HomeCardProps) {
  const client = useClient(accountId);
  const [items, setItems] = useState<Approval[]>([]);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!client) return;
    try {
      setItems(await listApprovals(client));
    } catch {
      // Keeps the last list when the server can't be reached.
    }
  }, [client]);

  usePoll(load, {
    intervalMs: POLL_MS,
    enabled: active,
    restartKey: refreshKey,
  });

  if (items.length === 0) return null;

  const answer = async (item: Approval, approve: boolean) => {
    if (!client) return;
    setBusy(item.id);
    try {
      const outcome = await decide(client, item.id, approve);
      toast.success(
        approve
          ? (outcome.summary ?? t("operations.approvalsCard.approved"))
          : t("operations.approvalsCard.rejected"),
      );
    } catch (error) {
      toast.error(
        toUserMessage(error, t("operations.approvalsCard.couldNotDecide")),
      );
    } finally {
      setBusy(null);
      await load();
    }
  };

  return (
    <HomeCard
      title={t("operations.approvalsCard.waitingForApproval")}
      icon={ShieldCheckIcon}
      meta={String(items.length)}
      action={t("operations.approvalsCard.seeAll")}
      onAction={() => router.push("/tabs/settings/Approvals" as never)}
    >
      {items.slice(0, SHOWN).map((item, index) => (
        <Pane
          key={item.id}
          tone="frame"
          edge={index ? "top" : undefined}
          className="gap-2 p-3"
        >
          <View>
            <Text className="text-normal" numberOfLines={1}>
              {item.run.actionId}
            </Text>
            <Text className="text-small text-fg-dim" numberOfLines={2}>
              {[item.run.hostName, item.run.username, item.reason]
                .filter(Boolean)
                .join(" | ")}
            </Text>
          </View>
          <View className="flex-row gap-2">
            <Button
              size="sm"
              disabled={busy === item.id}
              onPress={() => void answer(item, true)}
            >
              {t("operations.approvalsCard.approve")}
            </Button>
            <Button
              size="sm"
              variant="normal"
              disabled={busy === item.id}
              onPress={() => void answer(item, false)}
            >
              {t("operations.approvalsCard.reject")}
            </Button>
          </View>
        </Pane>
      ))}
    </HomeCard>
  );
}
