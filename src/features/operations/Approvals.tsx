import { useCallback, useEffect, useState } from "react";
import { RefreshControl, ScrollView } from "react-native";
import { useRouter } from "expo-router";
import { Screen } from "@/components/Screen";
import { toast } from "@/utils/toast";
import { Button, Card, EmptyState, LoadingState, Text } from "@/ui";
import { ShieldCheckIcon } from "@/ui/icons";
import { MONO_FONT } from "@/constants/fonts";
import { useThemeColor } from "@/contexts/ThemeContext";
import {
  decide,
  listApprovals,
  STATE_LABELS,
  useOperationsClient,
  type Approval,
} from "./api";
import { t } from "@/i18n";
import { toUserMessage } from "@/core/errors";

/**
 * Requests waiting for a person, with the exact input that would run.
 * Deciding needs the app's signed in session, which an API key can't do.
 */
export default function Approvals() {
  const router = useRouter();
  const client = useOperationsClient();
  const color = useThemeColor();
  const [items, setItems] = useState<Approval[] | null>(null);
  const [busy, setBusy] = useState<{
    id: string;
    approve: boolean;
  } | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!client) return;
    try {
      setItems(await listApprovals(client));
    } catch (error) {
      toast.error(
        toUserMessage(error, t("operations.approvals.couldNotLoadApprovals")),
      );
      setItems([]);
    }
  }, [client]);

  useEffect(() => {
    void load();
  }, [load]);

  const answer = async (item: Approval, approve: boolean) => {
    if (!client) return;
    setBusy({ id: item.id, approve });
    try {
      const outcome = await decide(client, item.id, approve);
      toast.success(
        approve
          ? (outcome.summary ??
              STATE_LABELS[outcome.status] ??
              t("operations.approvals.done"))
          : t("operations.approvals.rejected"),
      );
    } catch (error) {
      toast.error(
        toUserMessage(error, t("operations.approvals.couldNotDecide")),
      );
    } finally {
      setBusy(null);
      await load();
    }
  };

  return (
    <Screen
      title={t("operations.approvals.approvals")}
      onBack={() => router.back()}
    >
      <ScrollView
        contentContainerClassName="gap-3 p-3"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={color("fg-dim")}
            colors={[color("fg-dim")]}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
          />
        }
      >
        {!items ? (
          <LoadingState />
        ) : items.length === 0 ? (
          <EmptyState
            title={t("operations.approvals.nothingIsWaiting")}
            hint={t("operations.approvals.actionsARuleHoldsFor")}
          />
        ) : (
          items.map((item) => (
            <Card
              key={item.id}
              title={item.run.actionId}
              icon={ShieldCheckIcon}
              footer={
                <>
                  <Button
                    loading={busy?.id === item.id && busy.approve}
                    disabled={busy?.id === item.id}
                    onPress={() => void answer(item, true)}
                  >
                    {t("operations.approvals.approveAndRun")}
                  </Button>
                  <Button
                    variant="normal"
                    loading={busy?.id === item.id && !busy.approve}
                    disabled={busy?.id === item.id}
                    onPress={() => void answer(item, false)}
                  >
                    {t("operations.approvals.reject")}
                  </Button>
                </>
              }
            >
              <Text className="text-small text-fg-dim">
                {[item.run.hostName, item.run.username, item.reason]
                  .filter(Boolean)
                  .join(" | ")}
              </Text>
              <Text
                selectable
                className="text-small"
                style={{ fontFamily: MONO_FONT }}
              >
                {JSON.stringify(item.run.input ?? {}, null, 2)}
              </Text>
            </Card>
          ))
        )}
      </ScrollView>
    </Screen>
  );
}
