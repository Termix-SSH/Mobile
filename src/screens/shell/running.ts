import { useEffect, useState } from "react";
import {
  useTerminalSessions,
  type TerminalSession,
} from "@/contexts/TerminalSessionsContext";
import { displayTitle } from "@/contexts/session-tabs";
import { activeClient, useActiveClient } from "@/core/accounts";
import { useRepositories } from "@/core/data/hooks";
import { sessionHandles } from "@/core/sessions/handles";
import {
  isLive,
  useSessionStatuses,
  type SessionState,
} from "@/core/sessions/status";
import {
  sumTransfers,
  useTransferActivity,
  type TransferEntry,
  type TransferSum,
} from "@/core/transfers";
import {
  tunnelRunner,
  TUNNELS_TAB,
  useLocalTunnelStatuses,
  useServerTunnels,
} from "@/core/tunnels";
import type { StatusTone } from "@/ui";
import { t } from "@/i18n";
import { openTab } from "./navigate";

/** One thing that keeps going while you do something else. */
export interface RunningItem {
  id: string;
  label: string;
  note?: string;
  open: () => void;
  stop: () => void;
}

export interface Running {
  connections: RunningItem[];
  tunnels: RunningItem[];
  transfers: RunningItem[];
  sum: TransferSum | null;
}

/** The color of a session's state. */
export function sessionTone(state: SessionState | undefined): StatusTone {
  if (state === "connected") return "ok";
  if (state === "failed") return "error";
  return state && isLive(state) ? "warn" : "off";
}

const STATE: Record<SessionState, string> = {
  idle: t("shell.status.idle"),
  connecting: t("shell.status.connecting"),
  connected: t("shell.status.connected"),
  reconnecting: t("shell.status.reconnecting"),
  offline: t("shell.status.offline"),
  failed: t("shell.status.failed"),
  closed: t("shell.status.closed"),
};

export const stateText = (state: SessionState) => STATE[state];

/** What a tab's transfers are at, like "2 files, 40%" or "1 failed". */
export function transferNote(sum: TransferSum, percent: number | null) {
  if (!sum.active)
    return t("shell.status.transfersFailed", { count: sum.failed });
  const files = t("shell.status.files", { count: sum.active });
  return percent === null ? files : `${files}, ${percent}%`;
}

const DELAY_MS = 5000;

/** Round trip time of a connected session in ms, or null while unknown. */
export function useDelay(sessionId: string | null): number | null {
  const [read, setRead] = useState<{ id: string; ms: number | null } | null>(
    null,
  );
  useEffect(() => {
    if (!sessionId) return;
    let live = true;
    const ask = async () => {
      const ms = await Promise.resolve(
        sessionHandles.get(sessionId)?.delay?.() ?? null,
      ).catch(() => null);
      if (live) setRead({ id: sessionId, ms });
    };
    void ask();
    const timer = setInterval(() => void ask(), DELAY_MS);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [sessionId]);
  return read && read.id === sessionId ? read.ms : null;
}

/** Shows the session with this id. */
export function useShowSession() {
  const { setActiveSession } = useTerminalSessions();
  return (id: string) => {
    setActiveSession(id);
    openTab("/(tabs)/sessions");
  };
}

const connectionItem = (
  session: TerminalSession,
  open: (id: string) => void,
  stop: (id: string) => void,
): RunningItem => {
  const title = displayTitle(session);
  return {
    id: session.id,
    label: title,
    note: title === session.host.name ? undefined : session.host.name,
    open: () => open(session.id),
    stop: () => stop(session.id),
  };
};

/** Everything that keeps running. Asks the server for its tunnels only while `enabled`. */
export function useRunning(enabled: boolean): Running {
  const { sessions, removeSession, navigateToSessions } = useTerminalSessions();
  const statuses = useSessionStatuses();
  const show = useShowSession();
  const repos = useRepositories();
  const transfers: TransferEntry[] = useTransferActivity();
  useLocalTunnelStatuses();
  const server = useServerTunnels(useActiveClient(), enabled);

  // Local tunnels carry this device's host id, the server's carry its own.
  const openTunnels = async (hostId: number, onServer: boolean) => {
    const list = await repos.hosts.list();
    const host =
      (onServer && activeClient()
        ? list.find((h) => h.serverId != null && Number(h.serverId) === hostId)
        : undefined) ?? list.find((h) => h.id === hostId);
    if (host) await navigateToSessions(host, TUNNELS_TAB);
  };

  return {
    connections: sessions
      .filter((s) => {
        const state = statuses[s.id]?.state;
        return !!state && isLive(state);
      })
      .map((s) => connectionItem(s, show, removeSession)),
    tunnels: [
      ...tunnelRunner.active().map((job) => ({
        id: `local:${job.key}`,
        label: job.hostName,
        note: tunnelPort(job.key),
        open: () => void openTunnels(job.hostId, false),
        stop: () => tunnelRunner.stop(job.key),
      })),
      ...server.tunnels.map((tunnel) => ({
        id: `server:${tunnel.name}`,
        label: tunnel.hostName,
        note: tunnelPort(tunnel.name),
        open: () => void openTunnels(tunnel.hostId, true),
        stop: () => void server.stop(tunnel.name).catch(() => {}),
      })),
    ],
    transfers: transfers.map((entry) => ({
      id: entry.sessionId,
      label: entry.hostName,
      note: transferNote(entry, null),
      open: () => show(entry.sessionId),
      stop: () => (entry.active ? entry.cancel() : entry.clear()),
    })),
    sum: sumTransfers(transfers),
  };
}

/** Names look like id::index::host::source::target::port. */
function tunnelPort(name: string): string | undefined {
  const parts = name.split("::");
  return parts.length >= 6 ? `${parts[3]} > ${parts[5]}` : undefined;
}

export const isRunning = (running: Running) =>
  running.connections.length +
    running.tunnels.length +
    running.transfers.length >
  0;
