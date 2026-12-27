import { Platform } from "react-native";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { usePoll } from "@/core/exec/usePoll";
import { sessionLifecycle } from "@/core/sessions/lifecycle";
import type { AccountClient } from "@/core/api/AccountClient";
import type { DataRepositories } from "@/core/data/types";
import type { SSHHost, TunnelConnection } from "@/types";
import { LocalTunnelRunner } from "./runner";

export * from "./runner";

export const tunnelRunner = new LocalTunnelRunner({ platform: Platform.OS });
sessionLifecycle.register(tunnelRunner);

export function useLocalTunnelStatuses() {
  return useSyncExternalStore(
    tunnelRunner.subscribe,
    tunnelRunner.getSnapshot,
    tunnelRunner.getSnapshot,
  );
}

export type RunOn = "phone" | "server";
export const RUN_ON_PREF = "tunnels.runOn";

/**
 * Where a host's tunnels run. This device always uses the phone. A linked
 * server defaults to its relay and the host can pick the phone.
 */
export async function runOnFor(
  repos: DataRepositories,
  host: SSHHost,
  hasServer: boolean,
): Promise<RunOn> {
  if (!hasServer) return "phone";
  const saved = await repos.hostPrefs.get(host, RUN_ON_PREF).catch(() => null);
  return saved === "phone" ? "phone" : "server";
}

/**
 * A host's tunnels. A server with the saved routes is the source of truth,
 * everything else reads the list on the host.
 */
export async function loadTunnels(
  client: AccountClient | null,
  host: SSHHost,
): Promise<TunnelConnection[]> {
  const own = host.tunnelConnections ?? [];
  if (!client || !client.supportsSavedTunnels()) return own;
  try {
    const saved = await client.api.tunnels.getSavedTunnels();
    if (!saved) return own;
    return saved[Number(host.id)] ?? [];
  } catch {
    return own;
  }
}

/** The session tab that shows a host's tunnels. */
export const TUNNELS_TAB = "tunnel";

const SERVER_POLL_MS = 30_000;

export interface ServerTunnel {
  name: string;
  /** The server's id of the host it starts on. */
  hostId: number;
  hostName: string;
}

/** Reads the host out of a name made by pluginTunnelName. */
export function serverTunnel(name: string): ServerTunnel | null {
  const [id, , hostName] = name.split("::");
  const hostId = Number(id);
  return id && hostName && Number.isInteger(hostId)
    ? { name, hostId, hostName }
    : null;
}

/** Tunnels the linked server keeps connected. Asks only while `enabled`. */
export function useServerTunnels(
  client: AccountClient | null,
  enabled: boolean,
): { tunnels: ServerTunnel[]; stop: (name: string) => Promise<void> } {
  const [tunnels, setTunnels] = useState<ServerTunnel[]>([]);
  const on = enabled && !!client?.supports({ plugin: "tunnels", inCore: true });
  const load = useCallback(async () => {
    if (!client) return;
    const statuses = await client.api.tunnels.getTunnelStatuses();
    setTunnels(
      Object.entries(statuses).flatMap(([name, status]) =>
        status.connected ? (serverTunnel(name) ?? []) : [],
      ),
    );
  }, [client]);
  useEffect(() => setTunnels([]), [client, on]);
  usePoll(load, {
    intervalMs: SERVER_POLL_MS,
    enabled: on,
    restartKey: client?.serverUrl,
  });
  const stop = useCallback(
    async (name: string) => {
      await client?.api.tunnels.disconnectTunnel(name);
      setTunnels((list) => list.filter((tunnel) => tunnel.name !== name));
    },
    [client],
  );
  return { tunnels, stop };
}
