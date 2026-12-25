/**
 * Publishing pipeline for home-screen widgets.
 *
 * Callers hand over the data they already have - the Hosts screen supplies
 * hosts/statuses/metrics, the Snippets screen supplies snippets - and this
 * module keeps the merged picture, applies preferences, dedupes, and performs
 * the native hand-off.
 *
 * Every entry point is fire-and-forget safe: nothing here throws, so a widget
 * problem can never break a refresh elsewhere in the app.
 */

import { Appearance } from "react-native";
import {
  clearWidgetSnapshot,
  isWidgetSupported,
  reloadWidgets,
  setWidgetSnapshotJson,
} from "@/modules/termix-widgets";
import { tripletToHex } from "@/constants/theme";
import { getLookState, loadLook, resolveLook } from "@/core/look/look-store";
import { systemLogger } from "@/core/log/logger";
import type { SSHHost, ServerStatus, Snippet } from "@/types";
import {
  buildSignedOutSnapshot,
  buildWidgetSnapshot,
  isSnapshotEquivalent,
  type WidgetMetricsEntry,
} from "./snapshot";
import { loadWidgetPreferences } from "./preferences";
import { widgetPalette } from "./palette";
import { resetPowerWidget } from "./power";
import { clearSystem, hideFromSearch, publishSystem } from "./system";
import type { WidgetPalette, WidgetSnapshot } from "./types";

/**
 * Minimum gap between writes that carry the same content. Widget hosts wake a
 * process on every write, so we avoid re-publishing an unchanged payload more
 * often than this even when a screen refreshes aggressively.
 */
const UNCHANGED_REPUBLISH_INTERVAL_MS = 5 * 60 * 1000;

/**
 * Everything needed to rebuild a snapshot, merged from whichever screen last
 * reported. Held in memory only - it is rebuilt on the next refresh after a
 * cold start.
 */
interface SnapshotSource {
  hosts: SSHHost[];
  statuses: Record<number, ServerStatus>;
  metrics: Record<number, WidgetMetricsEntry>;
  snippets: Snippet[];
  serverUrl: string | null;
  authenticated: boolean;
}

const EMPTY_SOURCE: SnapshotSource = {
  hosts: [],
  statuses: {},
  metrics: {},
  snippets: [],
  serverUrl: null,
  authenticated: false,
};

let source: SnapshotSource = EMPTY_SOURCE;
/** Whether any screen has reported data this session. */
let sourcePopulated = false;
let lastPublished: WidgetSnapshot | null = null;
let lastPublishedAt = 0;
/** Serializes writes so two overlapping refreshes can't interleave. */
let writeChain: Promise<void> = Promise.resolve();

/** What the Hosts screen reports on every refresh. */
export interface HostSnapshotInput {
  hosts: SSHHost[];
  /** Left out by callers that only know the list. The last statuses stay. */
  statuses?: Record<number, ServerStatus>;
  metrics?: Record<number, WidgetMetricsEntry>;
  /** Optional: the Hosts screen fetches snippets alongside hosts. */
  snippets?: Snippet[];
  serverUrl?: string | null;
  authenticated: boolean;
}

/** The accent and colors the app draws with now, also with the app closed. */
async function resolveColors(): Promise<{
  accent: string;
  palette: WidgetPalette;
}> {
  await loadLook();
  const theme = resolveLook(getLookState(), Appearance.getColorScheme());
  return {
    accent: tripletToHex(theme.vars.accent),
    palette: widgetPalette(theme),
  };
}

/** Queues work so snapshots are written strictly in call order. */
function enqueue(task: () => Promise<void>): Promise<void> {
  writeChain = writeChain.then(task, task);
  return writeChain;
}

async function write(snapshot: WidgetSnapshot, force: boolean): Promise<void> {
  const unchanged = isSnapshotEquivalent(lastPublished, snapshot);
  const staleEnough =
    Date.now() - lastPublishedAt >= UNCHANGED_REPUBLISH_INTERVAL_MS;
  if (!force && unchanged && !staleEnough) return;

  const delivered = await setWidgetSnapshotJson(JSON.stringify(snapshot));
  if (delivered) {
    lastPublished = snapshot;
    lastPublishedAt = Date.now();
  }
}

/** Rebuilds from the merged source and writes when the result differs. */
async function rebuild(force: boolean): Promise<void> {
  const preferences = await loadWidgetPreferences();
  const { accent, palette } = await resolveColors();
  const snapshot = buildWidgetSnapshot({
    hosts: source.hosts,
    snippets: source.snippets,
    statuses: source.statuses,
    metrics: source.metrics,
    preferences,
    accent,
    serverUrl: source.serverUrl,
    authenticated: source.authenticated,
    palette,
  });
  await write(snapshot, force);
  await publishSystem(source, preferences);
}

function logFailure(message: string, error: unknown): void {
  systemLogger.warn(message, {
    operation: "widgets",
    errorMessage: error instanceof Error ? error.message : String(error),
  });
}

/**
 * Publishes the host side of the snapshot. Safe to call on every Hosts
 * refresh - redundant payloads are dropped.
 */
export async function publishHostSnapshot(
  input: HostSnapshotInput,
): Promise<void> {
  if (!isWidgetSupported) return;

  return enqueue(async () => {
    try {
      source = {
        ...source,
        hosts: input.hosts,
        statuses: input.statuses ?? source.statuses,
        metrics: input.metrics ?? source.metrics,
        // Only replace snippets when the caller actually fetched them.
        snippets: input.snippets ?? source.snippets,
        serverUrl: input.serverUrl ?? source.serverUrl,
        authenticated: input.authenticated,
      };
      sourcePopulated = true;
      await rebuild(false);
    } catch (error) {
      logFailure("[widgets] failed to publish snapshot", error);
    }
  });
}

/**
 * Publishes the snippet side of the snapshot, keeping the hosts already
 * reported. Called from the Snippets screen after a load or an edit.
 */
export async function publishSnippetSnapshot(
  snippets: Snippet[],
): Promise<void> {
  if (!isWidgetSupported) return;

  return enqueue(async () => {
    try {
      source = { ...source, snippets, authenticated: true };
      sourcePopulated = true;
      await rebuild(false);
    } catch (error) {
      logFailure("[widgets] failed to publish snippets", error);
    }
  });
}

/**
 * Re-publishes through the current preferences. Called when the user changes a
 * widget setting so the home screen updates immediately.
 */
export async function republishWithPreferences(): Promise<void> {
  if (!isWidgetSupported) return;
  return enqueue(async () => {
    try {
      // Nothing has been reported yet (e.g. the user opened Settings before the
      // Hosts screen loaded). Rebuilding would publish an empty snapshot and
      // blank the widgets, so nudge the host to re-render what it already has
      // and let the next refresh apply the change.
      if (!sourcePopulated) {
        await reloadWidgets();
        await hideFromSearch();
        return;
      }
      await rebuild(true);
    } catch (error) {
      logFailure("[widgets] failed to republish snapshot", error);
    }
  });
}

/**
 * Drops all data from the widgets - sign-out, server change, or the user
 * disabling widgets. Widgets fall back to their "sign in" state.
 */
export async function publishSignedOutSnapshot(): Promise<void> {
  if (!isWidgetSupported) return;
  return enqueue(async () => {
    try {
      source = EMPTY_SOURCE;
      sourcePopulated = false;
      await resetPowerWidget();
      await clearSystem();
      const { accent, palette } = await resolveColors();
      await write(buildSignedOutSnapshot(accent, Date.now(), palette), true);
    } catch (error) {
      logFailure("[widgets] failed to clear snapshot", error);
    }
  });
}

/** The widgets switch went off. The phone's search has its own switch. */
export async function publishWidgetsOff(): Promise<void> {
  if (!isWidgetSupported) return;
  if (!sourcePopulated) return publishSignedOutSnapshot();
  return enqueue(async () => {
    try {
      await resetPowerWidget();
      await rebuild(true);
    } catch (error) {
      logFailure("[widgets] failed to turn widgets off", error);
    }
  });
}

/** Removes the stored payload entirely (used on sign-out). */
export async function resetWidgets(): Promise<void> {
  if (!isWidgetSupported) return;
  return enqueue(async () => {
    try {
      source = EMPTY_SOURCE;
      sourcePopulated = false;
      await clearWidgetSnapshot();
      await clearSystem();
      await resetPowerWidget();
      lastPublished = null;
      lastPublishedAt = 0;
    } catch (error) {
      logFailure("[widgets] failed to reset widgets", error);
    }
  });
}

export type { WidgetMetricsEntry };
