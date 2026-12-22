import type { AlertItem } from "@/core/api/modules/alerts";
import { SHOWCASE } from "./enabled";

const minutesAgo = (n: number) =>
  new Date(Date.now() - n * 60_000).toISOString();

const ALERTS = [
  ["critical", "Disk almost full", "web-01 root volume is at 94%", 4, false],
  [
    "warning",
    "High memory",
    "db-01 has used over 90% for 10 minutes",
    38,
    false,
  ],
  [
    "success",
    "Backup finished",
    "Nightly backup of db-01 took 6 minutes",
    190,
    false,
  ],
  [
    "info",
    "Update available",
    "14 packages can be updated on web-01",
    1500,
    true,
  ],
] as const;

/** A made up inbox for preview shots, which have no linked server. */
export const showcaseInbox = SHOWCASE
  ? {
      api: {
        alerts: {
          canDelete: () => true,
          list: async () => ({
            items: ALERTS.map(
              ([severity, title, message, age, read], i) =>
                ({
                  id: String(i),
                  severity,
                  title,
                  message,
                  createdAt: minutesAgo(age),
                  read,
                }) as AlertItem,
            ),
            unread: 3,
          }),
          markRead: async () => {},
          remove: async () => {},
          clear: async () => {},
        },
      },
    }
  : null;
