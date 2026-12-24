import {
  isSpotlightSupported,
  setSpotlightJson,
  setSystemListJson,
} from "@/modules/termix-widgets";
import type { SSHHost, Snippet } from "@/types";
import { hostDisplayName, hostSubtitle } from "./snapshot";
import {
  appLockOn,
  loadSystemPreferences,
  namesAllowed,
} from "./system-preferences";
import { buildWidgetLink, type WidgetPreferences } from "./types";

/**
 * Every host and snippet, for the pickers of Shortcuts, the Control Center
 * button and the Android quick tile. The widget snapshot only has the few a
 * widget draws. Decoded by SystemList in Swift and Kotlin.
 */
export interface SystemHost {
  id: number;
  name: string;
  subtitle: string;
  url: string;
}

export interface SystemSnippet {
  id: number;
  name: string;
  folder: string;
}

export interface SystemList {
  version: number;
  hosts: SystemHost[];
  snippets: SystemSnippet[];
}

/** One host in the phone's own search. */
export interface SpotlightItem {
  id: string;
  title: string;
  detail: string;
  keywords: string[];
}

export interface SystemSource {
  hosts: SSHHost[];
  snippets: Snippet[];
}

export const SYSTEM_LIST_VERSION = 1;
const MAX_ENTRIES = 1000;

const byName = (a: { name: string }, b: { name: string }) =>
  a.name.localeCompare(b.name, undefined, { sensitivity: "base" });

const usable = <T extends { id: number }>(list: T[]) =>
  list.filter((item) => item && typeof item.id === "number");

/** Follows the widget settings: off is an empty list. */
export function buildSystemList(
  source: SystemSource,
  widgets: WidgetPreferences,
): SystemList {
  const on = widgets.enabled;
  return {
    version: SYSTEM_LIST_VERSION,
    hosts: on
      ? usable(source.hosts)
          .map((host) => ({
            id: host.id,
            name: hostDisplayName(host),
            subtitle: hostSubtitle(host, widgets.showAddresses),
            url: buildWidgetLink(host.id),
          }))
          .sort(byName)
          .slice(0, MAX_ENTRIES)
      : [],
    snippets:
      on && widgets.includeSnippets
        ? usable(source.snippets)
            .map((snippet) => ({
              id: snippet.id,
              name: (snippet.name ?? "").trim() || `Snippet ${snippet.id}`,
              folder: (snippet.folder ?? "").trim(),
            }))
            .sort(byName)
            .slice(0, MAX_ENTRIES)
        : [],
  };
}

export function buildSpotlightItems(
  hosts: SSHHost[],
  showAddresses: boolean,
): SpotlightItem[] {
  return usable(hosts)
    .slice(0, MAX_ENTRIES)
    .map((host) => {
      const address = showAddresses ? (host.ip ?? "").trim() : "";
      const tags = (host.tags ?? []).map((tag) => tag.trim()).filter(Boolean);
      return {
        id: String(host.id),
        title: hostDisplayName(host),
        detail: [hostSubtitle(host, showAddresses), ...tags]
          .filter(Boolean)
          .join(" | "),
        keywords: [address, ...tags].filter(Boolean),
      };
    });
}

let lastList: string | null = null;
/** What the phone's search should have. Only the newest is sent. */
let wantedItems: string | null = null;
let searchChain: Promise<void> = Promise.resolve();

/**
 * Not awaited by the widgets: iOS can take minutes to answer while it builds
 * its index, and they would keep their old theme and hosts until then.
 */
function sendToSearch(items: string): void {
  if (!isSpotlightSupported || items === wantedItems) return;
  wantedItems = items;
  searchChain = searchChain.then(async () => {
    if (items !== wantedItems) return;
    try {
      await setSpotlightJson(items);
    } catch {
      // The next change sends it again.
      if (items === wantedItems) wantedItems = null;
    }
  });
}

async function searchAllowed(): Promise<boolean> {
  const prefs = await loadSystemPreferences();
  return prefs.spotlight && namesAllowed(prefs, await appLockOn());
}

/** Takes hosts out of search when they may not be there any more. */
export async function hideFromSearch(): Promise<void> {
  if (!isSpotlightSupported || (await searchAllowed())) return;
  sendToSearch("[]");
}

/** Hands both to the phone. What is not in them any more is gone there too. */
export async function publishSystem(
  source: SystemSource,
  widgets: WidgetPreferences,
): Promise<void> {
  const list = JSON.stringify(buildSystemList(source, widgets));
  if (list !== lastList && (await setSystemListJson(list))) lastList = list;

  if (!isSpotlightSupported) return;
  sendToSearch(
    JSON.stringify(
      (await searchAllowed())
        ? buildSpotlightItems(source.hosts, widgets.showAddresses)
        : [],
    ),
  );
}

/** Signed out: nothing of the account stays with the phone. */
export async function clearSystem(): Promise<void> {
  lastList = null;
  sendToSearch("[]");
  await setSystemListJson(null);
}
