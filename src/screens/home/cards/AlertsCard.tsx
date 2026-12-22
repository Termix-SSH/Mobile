import { useCallback, useState } from "react";
import { router } from "expo-router";
import { BellIcon } from "@/ui/icons";
import { useClient } from "@/core/accounts";
import type { AlertItem } from "@/core/api/modules/alerts";
import { usePoll } from "@/core/exec";
import type { HomeCardProps } from "@/core/features/types";
import { setUnread } from "@/screens/notifications/unread";
import { ListRow, type ListRowTone } from "@/ui";
import { ago } from "@/utils/ago";
import { HomeCard } from "../HomeCard";
import { t } from "@/i18n";

const SHOWN = 5;
const POLL_MS = 60_000;

const TONE: Record<string, ListRowTone> = {
  critical: "error",
  error: "error",
  warning: "warn",
  success: "ok",
  info: "accent",
};

const openInbox = () => router.push("/tabs/settings/Notifications" as never);

/** Unread notifications. Hidden when there are none. */
export function AlertsCard({ accountId, active, refreshKey }: HomeCardProps) {
  const client = useClient(accountId);
  const [page, setPage] = useState<{ items: AlertItem[]; unread: number }>();

  const load = useCallback(async () => {
    if (!client || !client.api.alerts.available()) return;
    try {
      const next = await client.api.alerts.list({ unread: true, limit: SHOWN });
      setPage(next);
      setUnread(next.unread);
    } catch {
      // Keeps what it showed when the server can't be reached.
    }
  }, [client]);

  usePoll(load, {
    intervalMs: POLL_MS,
    enabled: active,
    restartKey: refreshKey,
  });

  const unread = page?.items.filter((a) => !a.read) ?? [];
  if (unread.length === 0) return null;

  return (
    <HomeCard
      title={t("home.cards.alertsCard.notifications")}
      icon={BellIcon}
      meta={t("home.cards.alertsCard.unread", {
        count: page?.unread ?? unread.length,
      })}
      action={t("home.cards.alertsCard.seeAll")}
      onAction={openInbox}
    >
      {unread.slice(0, SHOWN).map((item) => (
        <ListRow
          key={item.id}
          tone={TONE[item.severity] ?? "off"}
          title={item.title}
          meta={[item.message, ago(item.createdAt)].filter(Boolean).join(" | ")}
          onPress={openInbox}
        />
      ))}
    </HomeCard>
  );
}
