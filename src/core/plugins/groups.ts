import type { ServerPlugin } from "@/core/api/compat/server-features";

/**
 * Features Termix has built in since 27.1. Older servers list them as
 * plugins, and there the app treats them as part of Termix too.
 */
export const CORE_FEATURES: readonly string[] = [
  "acme-ssl",
  "alerts",
  "audit-tools",
  "classic-layout",
  "classic-themes",
  "cloud-providers",
  "docker",
  "file-manager",
  "homepage",
  "host-layout",
  "host-metrics",
  "host-status",
  "import-export",
  "ldap",
  "login-security",
  "opkssh",
  "original-layout",
  "proxmox",
  "remote-desktop",
  "secret-sources",
  "serial",
  "session-recording",
  "session-sharing",
  "simple-layout",
  "snippets",
  "ssh-terminal",
  "sso",
  "step-ca",
  "sync",
  "tailscale",
  "telemetry",
  "terminal-layout",
  "totp",
  "tunnels",
  "vault",
  "wake-on-lan",
  "wall-display",
  "warpgate",
  "web-endpoint",
  "webauthn",
];

/** Whether the server has its features built in (27.1+). */
export function hasBuiltInFeatures(plugins: ServerPlugin[] | null): boolean {
  return !!plugins?.some((plugin) => plugin.builtIn);
}

/**
 * - `builtIn`: part of Termix, never listed as a plugin.
 * - `community`: from the community registry, or installed by hand.
 * - `frozen`: made by the Termix team, which no longer works on it.
 */
export type PluginGroup = "builtIn" | "community" | "frozen";

/** Only the SSH login became built in; the plugin's device page did not. */
const PARTLY_BUILT_IN = "tailscale";

const TEAM_REPOSITORY = /^(git\+)?https?:\/\/github\.com\/termix-ssh\//i;

export function pluginGroup(plugin: ServerPlugin): PluginGroup {
  if (plugin.builtIn) return "builtIn";
  if (CORE_FEATURES.includes(plugin.id) && plugin.id !== PARTLY_BUILT_IN) {
    return "builtIn";
  }
  // Admins get where it was installed from. Everyone gets the repository.
  switch (plugin.tier) {
    case "official":
    case "bundled":
      return "frozen";
    case "community":
    case "custom":
      return "community";
    default:
      return TEAM_REPOSITORY.test(plugin.repository ?? "")
        ? "frozen"
        : "community";
  }
}
