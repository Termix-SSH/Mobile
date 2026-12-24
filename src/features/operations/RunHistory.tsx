import { useCallback, useEffect, useState } from "react";
import { RefreshControl, ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { Screen } from "@/components/Screen";
import {
  Badge,
  Button,
  EmptyState,
  List,
  ListRow,
  LoadingState,
  Table,
  Text,
  useConfirm,
  type BadgeVariant,
} from "@/ui";
import { useThemeColor } from "@/contexts/ThemeContext";
import { useWindowInfo } from "@/utils/window-class";
import { dateTime } from "@/utils/date-time";
import { toast } from "@/utils/toast";
import {
  cancelRun,
  listRuns,
  runControl,
  STATE_LABELS,
  undoRun,
  useOperationsClient,
  type Run,
} from "./api";
import { t } from "@/i18n";
import { toUserMessage } from "@/core/errors";

const VARIANT: Record<string, BadgeVariant> = {
  success: "ok",
  failed: "error",
  pending_approval: "warn",
  needs_interaction: "warn",
  interrupted: "warn",
};

/** Room for the badge and its button. */
const STATE_WIDTH = 220;

/** Below this the table would cut the action names, so it becomes a list. */
const TABLE_MIN_WIDTH = 760;

const when = (run: Run) => dateTime(run.createdAt);

function StatusBadge({ run }: { run: Run }) {
  return (
    <Badge variant={VARIANT[run.status] ?? "neutral"} className="self-center">
      {run.dryRun
        ? t("operations.runHistory.dryRun")
        : (STATE_LABELS[run.status] ?? run.status)}
    </Badge>
  );
}

/** Recent actions, from any device or surface, newest first. */
export default function RunHistory() {
  const router = useRouter();
  const client = useOperationsClient();
  const [runs, setRuns] = useState<Run[] | null>(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const confirm = useConfirm();
  const color = useThemeColor();
  const { isWide } = useWindowInfo();
  const [room, setRoom] = useState<number | null>(null);
  const asTable = room === null ? isWide : room >= TABLE_MIN_WIDTH;

  const load = useCallback(async () => {
    if (!client) return;
    try {
      setRuns(await listRuns(client));
      setError("");
    } catch (e) {
      setError(
        toUserMessage(e, t("operations.runHistory.couldNotLoadHistory")),
      );
    }
  }, [client]);

  useEffect(() => {
    void load();
  }, [load]);

  const control = async (run: Run, kind: "cancel" | "undo") => {
    if (!client) return;
    const ok = await confirm(
      kind === "cancel"
        ? {
            title: t("operations.runHistory.cancelThisRun"),
            description: run.hostName ?? undefined,
            confirmLabel: t("operations.runHistory.cancelRun"),
            cancelLabel: t("operations.runHistory.keep"),
          }
        : {
            title: t("operations.runHistory.undoThisRun"),
            description: t("operations.runHistory.thisRunsTheActionS"),
            confirmLabel: t("operations.runHistory.undo"),
          },
    );
    if (!ok) return;
    setBusy(run.id);
    try {
      if (kind === "cancel") {
        const cancelled = await cancelRun(client, run.id);
        if (cancelled) toast.success(t("operations.runHistory.cancelled"));
        else toast.error(t("operations.runHistory.itAlreadyFinished"));
      } else {
        const outcome = await undoRun(client, run.id);
        toast.success(
          outcome.summary ??
            STATE_LABELS[outcome.status] ??
            t("operations.runHistory.done"),
        );
      }
    } catch (e) {
      toast.error(
        toUserMessage(
          e,
          kind === "cancel"
            ? t("operations.runHistory.couldNotCancel")
            : t("operations.runHistory.couldNotUndo"),
        ),
      );
    } finally {
      setBusy(null);
      await load();
    }
  };

  const action = (run: Run) => {
    const kind = runControl(run);
    if (!kind) return null;
    return (
      <Button
        size="sm"
        variant="normal"
        loading={busy === run.id}
        onPress={() => void control(run, kind)}
      >
        {kind === "cancel"
          ? t("operations.runHistory.cancel")
          : t("operations.runHistory.undo")}
      </Button>
    );
  };

  return (
    <Screen
      title={t("operations.runHistory.runHistory")}
      onBack={() => router.back()}
    >
      <ScrollView
        testID="run-history"
        onLayout={(e) => setRoom(e.nativeEvent.layout.width)}
        contentContainerClassName="p-3"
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
        {error ? (
          <EmptyState title={error} />
        ) : !runs ? (
          <LoadingState />
        ) : runs.length === 0 ? (
          <EmptyState title={t("operations.runHistory.nothingHasRunYet")} />
        ) : asTable ? (
          <Table<Run>
            label={t("operations.runHistory.runHistory")}
            rows={runs}
            rowKey={(run) => run.id}
            columns={[
              {
                id: "action",
                label: t("operations.runHistory.action"),
                render: (run) => run.actionId,
              },
              {
                id: "host",
                label: t("operations.runHistory.host"),
                render: (run) => run.hostName ?? "",
              },
              {
                id: "result",
                label: t("operations.runHistory.result"),
                render: (run) => (
                  <Text numberOfLines={3} className="text-normal text-fg">
                    {run.summary ?? run.error ?? ""}
                  </Text>
                ),
              },
              {
                id: "when",
                label: t("operations.runHistory.when"),
                render: (run) => (
                  <Text numberOfLines={2} className="text-small text-fg-dim">
                    {when(run)}
                  </Text>
                ),
              },
              {
                id: "state",
                label: t("operations.runHistory.state"),
                width: STATE_WIDTH,
                render: (run) => (
                  <View className="flex-row items-center gap-2">
                    <StatusBadge run={run} />
                    {action(run)}
                  </View>
                ),
              },
            ]}
          />
        ) : (
          <List>
            {runs.map((run) => (
              <ListRow
                key={run.id}
                className="pr-3"
                title={run.actionId}
                meta={
                  <Text numberOfLines={2} className="text-small text-fg-dim">
                    {[run.hostName, run.summary ?? run.error, when(run)]
                      .filter(Boolean)
                      .join(" | ")}
                  </Text>
                }
                badges={<StatusBadge run={run} />}
                end={action(run)}
              />
            ))}
          </List>
        )}
      </ScrollView>
    </Screen>
  );
}
