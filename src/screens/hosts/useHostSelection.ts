import { useMemo, useState } from "react";
import { useTerminalSessions } from "@/contexts/TerminalSessionsContext";
import type { useHostsData } from "@/screens/hosts/useHostsData";
import type { SSHHost } from "@/types";
import { useConfirm } from "@/ui";
import { isSshHost } from "@/utils/hosts";
import { toast } from "@/utils/toast";
import { t as tr } from "@/i18n";
import { toUserMessage } from "@/core/errors";

/** Most terminals one bulk open starts, so a big selection can't flood the phone. */
export const BULK_OPEN_LIMIT = 8;

/** The picked hosts and what can be done to all of them. */
export function useHostSelection({
  hosts,
  repos,
}: Pick<ReturnType<typeof useHostsData>, "hosts" | "repos">) {
  const confirm = useConfirm();
  const { navigateToSessions } = useTerminalSessions();
  const [selected, setSelected] = useState<Set<number> | null>(null);
  const [moving, setMoving] = useState(false);
  const [nesting, setNesting] = useState(false);

  const selecting = selected !== null;
  const selectedHosts = useMemo(
    () => (selected ? hosts.filter((h) => selected.has(h.id)) : []),
    [hosts, selected],
  );
  const toggleSelected = (host: SSHHost) =>
    setSelected((prev) => {
      const next = new Set(prev ?? []);
      if (next.has(host.id)) next.delete(host.id);
      else next.add(host.id);
      return next;
    });

  /** Runs a write on the selected hosts this account owns. */
  const onOwn = async (
    run: (ids: number[]) => Promise<void>,
    done: string,
  ): Promise<void> => {
    const own = selectedHosts.filter((h) => !h.shared);
    const skipped = selectedHosts.length - own.length;
    try {
      if (own.length) await run(own.map((h) => h.id));
      toast.success(
        skipped
          ? tr("hosts.sharedLeftAsTheyAre", { done, count: skipped })
          : done,
      );
      setSelected(null);
    } catch (e: any) {
      toast.error(toUserMessage(e, tr("hosts.couldNotUpdateTheHosts")));
    }
  };

  const bulkPin = (pin: boolean) =>
    onOwn(
      (ids) => repos.hosts.bulkUpdate(ids, { pin }),
      pin ? tr("hosts.pinnedDone") : tr("hosts.unpinnedDone"),
    );

  const bulkMove = (folder: string) => {
    setMoving(false);
    void onOwn(
      (ids) => repos.hosts.bulkUpdate(ids, { folder }),
      folder.trim()
        ? tr("hosts.movedTo", { value: folder.trim() })
        : tr("hosts.movedOutOfFolders"),
    );
  };

  const bulkNest = (parentHostId: number) => {
    setNesting(false);
    const parent = hosts.find((h) => h.id === parentHostId);
    void onOwn(
      (ids) => repos.hosts.bulkUpdate(ids, { parentHostId }),
      tr("hosts.movedUnder", { value: parent?.name ?? tr("hosts.theHost") }),
    );
  };

  const bulkDelete = async () => {
    const own = selectedHosts.filter((h) => !h.shared);
    if (own.length === 0) {
      toast.error(tr("hosts.sharedHostsCanTBe"));
      return;
    }
    const ok = await confirm({
      title: tr("hosts.deleteHosts", { count: own.length }),
      description: own
        .slice(0, 5)
        .map((h) => h.name)
        .join(", "),
      confirmLabel: tr("hosts.delete2"),
    });
    if (!ok) return;
    await onOwn(async (ids) => {
      for (const id of ids) await repos.hosts.remove(id);
    }, tr("hosts.deletedDone"));
  };

  const bulkOpen = async () => {
    const ssh = selectedHosts.filter(isSshHost).slice(0, BULK_OPEN_LIMIT);
    if (ssh.length === 0) {
      toast.error(tr("hosts.noneOfTheseHostsOpen"));
      return;
    }
    setSelected(null);
    for (const host of ssh) await navigateToSessions(host);
  };

  return {
    selected,
    setSelected,
    selecting,
    selectedHosts,
    toggleSelected,
    moving,
    setMoving,
    nesting,
    setNesting,
    bulkPin,
    bulkMove,
    bulkNest,
    bulkDelete,
    bulkOpen,
  };
}
