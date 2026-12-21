import type { AccountClient } from "../AccountClient";

/** What the registry says about one plugin, past what the server lists. */
export interface PluginNote {
  /** A short message, like a known problem. */
  notice?: string;
  /** The community developer whose copy can take the plugin over. */
  newMaintainer?: string;
}

const text = (value: unknown) =>
  typeof value === "string" && value.trim() ? value.trim() : undefined;

export function parsePluginNotes(data: any): Record<string, PluginNote> {
  const list = Array.isArray(data) ? data : data?.plugins;
  const out: Record<string, PluginNote> = {};
  if (!Array.isArray(list)) return out;
  for (const entry of list) {
    if (!entry || typeof entry.id !== "string") continue;
    const notice = text(entry.notice);
    const adoption = entry.adoption;
    // A claim with no version has nothing to switch to yet.
    const newMaintainer =
      adoption && !adoption.active && adoption.version
        ? text(adoption.developer)
        : undefined;
    if (notice || newMaintainer) {
      out[entry.id] = {
        ...(notice ? { notice } : {}),
        ...(newMaintainer ? { newMaintainer } : {}),
      };
    }
  }
  return out;
}

export function createPluginRegistryApi(c: AccountClient) {
  /** Only admins may read the registry, and it may be out of reach: then none. */
  async function notes(): Promise<Record<string, PluginNote>> {
    try {
      const response = await c.http.auth.get("/plugins/registry");
      return parsePluginNotes(response.data);
    } catch {
      return {};
    }
  }

  return { notes };
}

export type PluginRegistryApi = ReturnType<typeof createPluginRegistryApi>;
