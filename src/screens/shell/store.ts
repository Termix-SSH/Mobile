import { useSyncExternalStore } from "react";
import { plainStore } from "@/core/storage/kv";

/** How this device's sidebar looks. */
export interface SidebarPrefs {
  hidden: boolean;
  /** Page ids in the order they show, see pages.ts. */
  pinned: string[];
  /** Folder paths, and host ids as "host:<id>", that are folded away. */
  closed: string[];
}

const KEY = "shell.sidebar";
export const DEFAULT_SIDEBAR: SidebarPrefs = {
  hidden: false,
  pinned: ["home", "sessions", "tools"],
  closed: [],
};

let current = DEFAULT_SIDEBAR;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

const strings = (value: unknown, fallback: string[]) =>
  Array.isArray(value)
    ? [...new Set(value.filter((v): v is string => typeof v === "string"))]
    : fallback;

function set(next: SidebarPrefs) {
  current = next;
  listeners.forEach((l) => l());
}

export function loadSidebar(): Promise<void> {
  loading ??= plainStore.getJson<Partial<SidebarPrefs>>(KEY).then((saved) => {
    // A change made before the load finished wins.
    if (!saved || current !== DEFAULT_SIDEBAR) return;
    set({
      hidden: saved.hidden === true,
      pinned: strings(saved.pinned, DEFAULT_SIDEBAR.pinned),
      closed: strings(saved.closed, []),
    });
  });
  return loading;
}

export function updateSidebar(patch: Partial<SidebarPrefs>) {
  set({ ...current, ...patch });
  plainStore.setJson(KEY, current).catch(() => {});
}

const without = (list: string[], id: string) => list.filter((v) => v !== id);
const toggled = (list: string[], id: string) =>
  list.includes(id) ? without(list, id) : [...list, id];

export const togglePin = (id: string) =>
  updateSidebar({ pinned: toggled(current.pinned, id) });
export const toggleClosed = (id: string) =>
  updateSidebar({ closed: toggled(current.closed, id) });

/** For tests. */
export function resetSidebar() {
  loading = null;
  set(DEFAULT_SIDEBAR);
}

function subscribe(l: () => void) {
  listeners.add(l);
  void loadSidebar();
  return () => {
    listeners.delete(l);
  };
}

export function useSidebar(): SidebarPrefs {
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => current,
  );
}
