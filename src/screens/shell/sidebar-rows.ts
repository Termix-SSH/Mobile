import type { TerminalSession } from "@/contexts/TerminalSessionsContext";
import {
  buildHostTree,
  collectFolderPaths,
  flattenTree,
  folderCounts,
  sortHostTree,
  type HostListRow,
} from "@/screens/hosts/navigation/hostTree";
import type { SSHHost } from "@/types";

type Session = Pick<TerminalSession, "id" | "accountId" | "host">;

export type SidebarRow<S extends Session = TerminalSession> =
  | (Extract<HostListRow, { kind: "folder" }> & { hosts: number })
  | Extract<HostListRow, { kind: "host" }>
  /** `loose` has no host above it, so it says which one it is on. */
  | { kind: "session"; key: string; depth: number; session: S; loose: boolean };

const hostKey = (id: number) => `host:${id}`;
export const closedHostKey = hostKey;

const unknown = () => "unknown" as const;

/**
 * The host tree with every open session right under its host. Sessions whose
 * host is not on screen come first: the folder is closed, or it belongs to
 * another account.
 */
export function sidebarRows<S extends Session>({
  hosts,
  folderColors,
  sessions,
  accountId,
  closed,
}: {
  hosts: SSHHost[];
  folderColors: Record<string, string | undefined>;
  sessions: S[];
  accountId: string;
  /** Folder paths, and hosts as closedHostKey, that are folded away. */
  closed: string[];
}): SidebarRow<S>[] {
  const tree = sortHostTree(
    buildHostTree(hosts, folderColors),
    "default",
    unknown,
  );
  const shut = new Set(closed);
  const open = new Set(collectFolderPaths(tree).filter((p) => !shut.has(p)));
  const shutHosts = new Set(
    hosts.filter((h) => shut.has(hostKey(h.id))).map((h) => h.id),
  );
  const placed = new Set<string>();
  const rows: SidebarRow<S>[] = [];
  for (const row of flattenTree(tree, open, shutHosts)) {
    if (row.kind === "folder") {
      rows.push({ ...row, hosts: folderCounts(row.node, unknown).total });
      continue;
    }
    rows.push(row);
    for (const session of sessions) {
      if (session.accountId !== accountId || session.host.id !== row.host.id)
        continue;
      placed.add(session.id);
      rows.push({
        kind: "session",
        key: `s:${session.id}`,
        depth: row.depth + 1,
        session,
        loose: false,
      });
    }
  }
  const loose = sessions
    .filter((s) => !placed.has(s.id))
    .map((session) => ({
      kind: "session" as const,
      key: `s:${session.id}`,
      depth: 0,
      session,
      loose: true,
    }));
  return [...loose, ...rows];
}
