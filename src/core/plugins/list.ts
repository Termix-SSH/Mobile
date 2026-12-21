import type { ServerPlugin } from "@/core/api/compat/server-features";
import type { FeatureRegistry } from "@/core/features/registry";
import { t } from "@/i18n";
import { pluginGroup } from "./groups";
import { framePlugin, type FramePlugin } from "./webview";

export type PluginState = "on" | "off" | "failed";

/** On, off, or turned on but not running (failed, safe mode, still loading). */
export function pluginState(plugin: ServerPlugin): PluginState {
  if (plugin.active) return "on";
  if (plugin.enabled && plugin.state && plugin.state !== "disabled") {
    return "failed";
  }
  return "off";
}

export function stateLabel(plugin: ServerPlugin): string {
  const state = pluginState(plugin);
  if (state === "on") return t("plugins.list.on");
  if (state === "off") return t("plugins.list.off");
  return plugin.state === "safe-mode"
    ? t("plugins.list.safeMode")
    : t("plugins.list.notRunning");
}

/** One plugin on the Plugins page. */
export interface PluginRow {
  plugin: ServerPlugin;
  name: string;
  state: PluginState;
  stateLabel: string;
  /** What has to be fixed before it works, in a few words. */
  problem: string | null;
  /** Its pages in the app, or null when it has none to open. */
  frame: FramePlugin | null;
}

function problemOf(
  plugin: ServerPlugin,
  frame: FramePlugin | null,
): string | null {
  if (plugin.needsUpdate) return t("plugins.list.needsAnUpdate");
  if (pluginState(plugin) === "failed") return stateLabel(plugin);
  if (plugin.mobile?.mode === "native" || frame?.fit === "update-app") {
    return t("plugins.list.needsANewerApp");
  }
  if (frame?.fit === "update-plugin") return t("plugins.list.needsAnUpdate");
  return null;
}

/**
 * The plugins somebody installed on the server, in two lists by name.
 * What is built into Termix is left out.
 */
export function pluginLists(
  plugins: ServerPlugin[] | null,
  registry: FeatureRegistry,
  device: "phone" | "tablet",
): { community: PluginRow[]; frozen: PluginRow[] } {
  const out = { community: [] as PluginRow[], frozen: [] as PluginRow[] };
  for (const plugin of plugins ?? []) {
    const group = pluginGroup(plugin);
    if (group === "builtIn") continue;
    const frame = framePlugin(plugin, registry, device);
    out[group].push({
      plugin,
      name: plugin.name ?? plugin.id,
      state: pluginState(plugin),
      stateLabel: stateLabel(plugin),
      problem: problemOf(plugin, frame),
      frame,
    });
  }
  const byName = (a: PluginRow, b: PluginRow) => a.name.localeCompare(b.name);
  out.community.sort(byName);
  out.frozen.sort(byName);
  return out;
}

/** Why a plugin can't open, in plain words. */
export function unavailableText(entry: ServerPlugin | null): {
  title: string;
  hint: string;
} {
  if (!entry) {
    return {
      title: t("plugins.list.notOnThisServer"),
      hint: t("plugins.list.thePluginIsNotInstalled"),
    };
  }
  const state = pluginState(entry);
  if (state === "off") {
    return {
      title: t("plugins.list.turnedOffOnTheServer"),
      hint: t("plugins.list.itOpensHereAgainWhen"),
    };
  }
  if (state === "failed") {
    return {
      title: t("plugins.list.notRunningOnTheServer"),
      hint:
        entry.state === "safe-mode"
          ? t("plugins.list.theServerIsInSafe")
          : t("plugins.list.thePluginDidNotStart"),
    };
  }
  return {
    title: t("plugins.list.nothingToOpen"),
    hint: t("plugins.list.itHasNoPageFor"),
  };
}
