import type {
  PluginFrameInfo,
  ServerPlugin,
} from "@/core/api/compat/server-features";
import type { FeatureRegistry } from "@/core/features/registry";
import type { SSHHost } from "@/types";
import { apiFit, type ApiFit } from "./compat";
import { CORE_FEATURES, pluginGroup } from "./groups";
import { humanize } from "./host-settings";

/** A host view shows only on hosts with this plugin host setting on. */
export interface HostGate {
  setting: string;
  /** What a host that never saved the setting has. */
  defaultOn?: boolean;
  /** Also needs SSH on for the host. */
  ssh?: boolean;
}

/** One plugin view the app can open in a web view. */
export interface FrameView {
  /** The plugin's tab or panel id. */
  view: string;
  titleKey?: string;
  /** Lucide icon name. */
  icon?: string;
  /** Opens from a host (the tab lists `host-context-menu`). */
  host: boolean;
  /** The host setting that must be on for the view to show on a host. */
  gate?: HostGate;
}

export interface FramePlugin {
  id: string;
  name: string;
  icon?: string;
  /** The bundle beside frontend.js the app loads. */
  entry: string;
  frame: PluginFrameInfo;
  views: FrameView[];
  /** Its engine.api against the app's copy of the SDK. */
  fit: ApiFit;
  /** Declared capabilities; none when the server did not say. */
  capabilities?: string[];
}

interface TabEntry {
  id?: unknown;
  titleKey?: unknown;
  icon?: unknown;
  openFrom?: unknown;
}

function asList(value: unknown): TabEntry[] {
  return Array.isArray(value)
    ? value.filter((v): v is TabEntry => !!v && typeof v === "object")
    : [];
}

/** Core pages an older server serves from its plugins, that a phone can show. */
const FRAMED_CORE = new Set([
  "acme-ssl",
  "alerts",
  "audit-tools",
  "cloud-providers",
  "homepage",
  "login-security",
  "proxmox",
  "session-recording",
  "session-sharing",
  "tailscale",
  "wake-on-lan",
]);

/** Team plugins that need a USB port or a second desktop window. */
const DESKTOP_ONLY = new Set(["serial", "web-endpoint"]);

/**
 * Whether the app may open a plugin that does not name its phone views. The
 * team's frozen plugins never will, so their pages open as they are.
 */
function opensUndeclared(plugin: ServerPlugin): boolean {
  if (plugin.builtIn || CORE_FEATURES.includes(plugin.id)) {
    return FRAMED_CORE.has(plugin.id);
  }
  return pluginGroup(plugin) === "frozen" && !DESKTOP_ONLY.has(plugin.id);
}

/** Tabs a plugin opens itself, with nothing to show when opened by hand. */
const INTERNAL_VIEWS = new Set(["connect-verify"]);

/** Views whose host switch is a field of its own, not the plugin's enableKey. */
const FIELD_GATES: Record<string, HostGate> = {
  "ai-agents": { setting: "enableAiAssistant", ssh: true },
  "proxmox-stats": { setting: "enableProxmoxStats" },
};

/** Host tools that also work on hosts with SSH off. */
const WITHOUT_SSH = new Set(["automations", "reverse-proxy"]);

function gateFor(plugin: ServerPlugin, view: FrameView): HostGate | undefined {
  if (!view.host) return undefined;
  if (FIELD_GATES[view.view]) return FIELD_GATES[view.view];
  const settings = plugin.hostSettings;
  if (!settings?.enableKey) return undefined;
  const gate: HostGate = { setting: settings.enableKey };
  if (settings.enableDefault) gate.defaultOn = true;
  if (settings.editorGroup === "ssh" && !WITHOUT_SSH.has(plugin.id)) {
    gate.ssh = true;
  }
  return gate;
}

function viewsOf(
  frame: PluginFrameInfo,
  wanted: string[] | undefined,
  declared: boolean,
): FrameView[] {
  const out: FrameView[] = [];
  const add = (entry: TabEntry, host: boolean) => {
    if (typeof entry.id !== "string" || !entry.id) return;
    if (out.some((v) => v.view === entry.id)) return;
    out.push({
      view: entry.id,
      titleKey: typeof entry.titleKey === "string" ? entry.titleKey : undefined,
      icon: typeof entry.icon === "string" ? entry.icon : undefined,
      host,
    });
  };
  // The team's plugins never name their panels for the app, and a panel is the
  // main page of the ones that have it, like Fleets and Tailscale.
  if (!declared) {
    for (const panel of asList(frame.contributes.panels)) add(panel, false);
  }
  for (const tab of asList(frame.contributes.tabs)) {
    const from = Array.isArray(tab.openFrom) ? tab.openFrom : [];
    add(tab, from.includes("host-context-menu"));
  }
  // Community panels are offered only when the manifest names them for the app.
  if (wanted) {
    for (const panel of asList(frame.contributes.panels)) add(panel, false);
    return out.filter((v) => wanted.includes(v.view));
  }
  return declared ? out : out.filter((v) => !INTERNAL_VIEWS.has(v.view));
}

/**
 * The plugin as a web view, or null when the app shows it some other way or
 * not at all. Community plugins must say `contributes.mobile.mode:
 * "webview"`; the ones the Termix team froze open without it.
 */
export function framePlugin(
  plugin: ServerPlugin,
  registry: FeatureRegistry,
  device: "phone" | "tablet",
): FramePlugin | null {
  if (!plugin.active || !plugin.frame) return null;
  // The app's own screens win over the views they replace.
  const natives = registry
    .forPlugin(plugin.id)
    .filter((def) => def.source !== "webview");
  if (natives.some((def) => !def.replacesViews)) return null;
  const replaced = new Set(natives.flatMap((def) => def.replacesViews ?? []));
  const mobile = plugin.mobile;
  if (mobile) {
    if (mobile.mode !== "webview") return null;
    if (mobile.sizes && !mobile.sizes.includes(device)) return null;
  } else if (!opensUndeclared(plugin)) {
    return null;
  }
  const views = viewsOf(plugin.frame, mobile?.views, !!mobile)
    .filter((view) => !replaced.has(view.view))
    .map((view) => {
      const gate = gateFor(plugin, view);
      return gate ? { ...view, gate } : view;
    });
  if (!views.length) return null;
  return {
    id: plugin.id,
    name: plugin.name ?? humanize(plugin.id),
    icon: plugin.frame.icon,
    entry: mobile?.entry ?? "frontend.js",
    frame: plugin.frame,
    views,
    fit: apiFit(plugin.engine?.api, "webview"),
    capabilities: plugin.capabilities ?? [],
  };
}

/** Every plugin on the server that opens in a web view. */
export function framePlugins(
  plugins: ServerPlugin[] | null,
  registry: FeatureRegistry,
  device: "phone" | "tablet",
): FramePlugin[] {
  return (plugins ?? [])
    .map((plugin) => framePlugin(plugin, registry, device))
    .filter((p): p is FramePlugin => !!p)
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Whether a host view should show for this host. */
export function hostAllows(
  pluginId: string,
  view: FrameView,
  host: Pick<SSHHost, "enableSsh" | "pluginSettings">,
): boolean {
  if (!view.gate) return true;
  if (view.gate.ssh && host.enableSsh === false) return false;
  const saved = host.pluginSettings?.[pluginId]?.[view.gate.setting];
  return typeof saved === "boolean" ? saved : !!view.gate.defaultOn;
}

/** A label for a view when its strings have not loaded: "proxmox-stats" is "Proxmox stats". */
export function viewLabel(plugin: FramePlugin, view: FrameView): string {
  if (plugin.views.length === 1) return plugin.name;
  const words = view.view.replace(/[-_]+/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Looks a key up in a plugin's locale file, nested by dots. */
export function translate(
  strings: Record<string, unknown> | undefined,
  key: string | undefined,
): string | null {
  if (!strings || !key) return null;
  let node: unknown = strings;
  for (const part of key.split(".")) {
    if (!node || typeof node !== "object") return null;
    node = (node as Record<string, unknown>)[part];
  }
  return typeof node === "string" ? node : null;
}
