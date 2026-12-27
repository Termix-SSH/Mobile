import { useCallback, useEffect, useState } from "react";
import { RefreshControl, ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { BellIcon, CheckIcon, ChecklistIcon, TrashIcon } from "@/ui/icons";
import { Screen } from "@/components/Screen";
import { useActiveClient } from "@/core/accounts";
import type { AlertItem } from "@/core/api/modules/alerts";
import { setUnread } from "@/screens/notifications/unread";
import { showcaseInbox } from "@/showcase/alerts";
import { dateTime } from "@/utils/date-time";
import { toast } from "@/utils/toast";
import {
  ActionRow,
  Button,
  EmptyState,
  IconButton,
  ListRow,
  LoadingState,
  Segmented,
  Text,
  type MenuItem,
} from "@/ui";
import { useBottomInset } from "@/ui/bottom-inset";
import { t } from "@/i18n";
import { toUserMessage } from "@/core/errors";
import { useLatest } from "@/utils/use-latest";
import { alertTone } from "./tone";

type Filter = "unread" | "all";

/** The server's alerts for this user, newest first. */
export default function Notifications() {
  const router = useRouter();
  const bottom = useBottomInset();
  const active = useActiveClient();
  const client = active ?? showcaseInbox;
  const [view, setView] = useState<Filter>("unread");
  const [items, setItems] = useState<AlertItem[] | null>(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);
  const canDelete = client?.api.alerts.canDelete() ?? false;

  const begin = useLatest();
  const load = useCallback(async () => {
    if (!client) return setItems([]);
    const live = begin();
    try {
      const page = await client.api.alerts.list({ unread: view === "unread" });
      if (!live()) return;
      setItems(page.items);
      setUnread(page.unread);
      setError("");
    } catch (e: any) {
      if (!live()) return;
      setError(toUserMessage(e, t("notifications.couldNotLoadNotifications")));
      setItems([]);
    }
  }, [begin, client, view]);

  useEffect(() => {
    void load();
  }, [load]);

  const run = async (work: () => Promise<void>, failed: string) => {
    setBusy(true);
    try {
      await work();
    } catch (e: any) {
      toast.error(toUserMessage(e, failed));
    } finally {
      setBusy(false);
      await load();
    }
  };

  const markRead = (item: AlertItem) => {
    // Hide it right away in the unread view.
    setItems((prev) =>
      view === "unread"
        ? (prev ?? []).filter((a) => a.id !== item.id)
        : (prev ?? []).map((a) =>
            a.id === item.id ? { ...a, read: true } : a,
          ),
    );
    void run(
      () => client!.api.alerts.markRead([item.id]),
      t("notifications.couldNotMarkRead"),
    );
  };

  const remove = (item: AlertItem) => {
    setItems((prev) => (prev ?? []).filter((a) => a.id !== item.id));
    void run(
      () => client!.api.alerts.remove(item.id),
      t("notifications.couldNotDelete"),
    );
  };

  const hasUnread = (items ?? []).some((a) => !a.read);

  const menu = (item: AlertItem): MenuItem[] => [
    ...(item.read
      ? []
      : [
          {
            id: "read",
            label: t("notifications.markRead"),
            icon: CheckIcon,
            onPress: () => markRead(item),
          },
        ]),
    ...(canDelete
      ? [
          {
            id: "delete",
            label: t("notifications.delete"),
            icon: TrashIcon,
            destructive: true,
            onPress: () => remove(item),
          },
        ]
      : []),
  ];

  return (
    <Screen title={t("notifications.notifications")} onBack={router.back}>
      <ActionRow
        fit
        end={
          canDelete ? (
            <IconButton
              icon={TrashIcon}
              label={t("notifications.clearReadNotifications")}
              disabled={busy}
              onPress={() =>
                void run(
                  () => client!.api.alerts.clear(true),
                  t("notifications.couldNotClear"),
                )
              }
            />
          ) : null
        }
      >
        <Button
          disabled={busy || !hasUnread}
          icon={<ChecklistIcon />}
          onPress={() =>
            void run(
              () => client!.api.alerts.markRead("all"),
              t("notifications.couldNotMarkRead"),
            )
          }
        >
          {t("notifications.markAllRead")}
        </Button>
        {canDelete ? (
          <View className="min-w-0 max-w-form-label flex-1">
            <Segmented
              value={view}
              onChange={(next) => {
                if (next === view) return;
                setItems(null);
                setView(next);
              }}
              options={[
                { value: "unread", label: t("notifications.unread2") },
                { value: "all", label: t("notifications.all") },
              ]}
            />
          </View>
        ) : null}
      </ActionRow>
      {items === null ? (
        <LoadingState />
      ) : (
        <ScrollView
          contentContainerStyle={{ paddingBottom: bottom }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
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
          ) : items.length === 0 ? (
            <EmptyState
              icon={BellIcon}
              title={
                view === "unread"
                  ? t("notifications.noUnreadNotifications")
                  : t("notifications.nothingHere")
              }
            />
          ) : (
            items.map((item) => (
              <ListRow
                key={item.id}
                tone={alertTone(item.severity)}
                dimmed={item.read}
                title={item.title}
                meta={
                  <Text numberOfLines={2} className="text-small text-fg-dim">
                    {[
                      item.message,
                      item.createdAt ? dateTime(item.createdAt) : null,
                    ]
                      .filter(Boolean)
                      .join(" | ")}
                  </Text>
                }
                menu={menu(item)}
              />
            ))
          )}
        </ScrollView>
      )}
    </Screen>
  );
}
