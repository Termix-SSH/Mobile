import { useEffect, useSyncExternalStore } from "react";
import { usePathname } from "expo-router";
import { activeClient, useActiveAccount } from "@/core/accounts";

// One unread count shared by every header bell and the inbox screen.
let count = 0;
const listeners = new Set<() => void>();

export function setUnread(next: number) {
  if (next === count) return;
  count = Math.max(0, next);
  listeners.forEach((l) => l());
}

export async function refreshUnread() {
  const client = activeClient();
  if (!client || !client.api.alerts.available()) return setUnread(0);
  try {
    const next = await client.api.alerts.unreadCount();
    // The account may have changed while it asked.
    if (activeClient() === client) setUnread(next);
  } catch {
    // Keeps the last count when the server can't be reached.
  }
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

// The screen it was last asked on, so several bells ask once.
let askedFor = "";

/** The unread alert count, checked again on every change of screen or account. */
export function useUnreadAlerts(): number {
  const where = `${useActiveAccount().id} ${usePathname()}`;
  useEffect(() => {
    if (askedFor === where) return;
    askedFor = where;
    void refreshUnread();
  }, [where]);
  return useSyncExternalStore(
    subscribe,
    () => count,
    () => count,
  );
}
