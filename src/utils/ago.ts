import { t } from "@/i18n";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** "5m ago", "3h ago" or "2d ago", from a minute up to a week. */
export function shortAgo(ms: number): string | null {
  if (ms < MINUTE || ms >= 7 * DAY) return null;
  if (ms < HOUR)
    return t("utils.ago.minutesAgo", { value: Math.floor(ms / MINUTE) });
  if (ms < DAY)
    return t("utils.ago.hoursAgo", { value: Math.floor(ms / HOUR) });
  return t("utils.ago.daysAgo", { value: Math.floor(ms / DAY) });
}

/** "just now", "5m ago", "3h ago", "2d ago", then a short date. */
export function ago(iso: string | null | undefined, now = Date.now()): string {
  if (!iso) return "";
  const time = Date.parse(iso);
  if (!Number.isFinite(time)) return "";
  if (now - time < MINUTE) return t("utils.ago.justNow");
  return (
    shortAgo(now - time) ??
    new Date(time).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
    })
  );
}
