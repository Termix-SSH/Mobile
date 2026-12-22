import { toUserMessage } from "@/core/errors";
import { t as tr } from "@/i18n";
import type { useConfirm } from "@/ui";
import { toast } from "@/utils/toast";
import { TrashUnavailableError } from "./backend/sftp";
import type { FileBackend, FileEntry } from "./backend/types";
import type { NameDialog } from "./name-dialog";
import type { Run } from "./useBusy";

const what = (entries: FileEntry[]) =>
  entries.length === 1
    ? entries[0].name
    : tr("fileManager.itemCount", { count: entries.length });

/** Deleting, copying, moving, naming and making things on the host. */
export function useFileChanges({
  backend,
  path,
  confirm,
  confirmBeforeTrash,
  run,
  setBusy,
  refresh,
}: {
  backend: FileBackend | null;
  path: string;
  confirm: ReturnType<typeof useConfirm>;
  confirmBeforeTrash: boolean;
  run: Run;
  setBusy: (label: string | null) => void;
  refresh: () => void;
}) {
  const removeEntries = async (entries: FileEntry[]) => {
    if (!backend || !entries.length) return;
    const name = what(entries);
    const permanent = !backend.trash;
    if (
      (permanent || confirmBeforeTrash) &&
      !(await confirm({
        title: permanent
          ? tr("fileManager.delete", { what: name })
          : tr("fileManager.moveToTheTrash", { what: name }),
        description: permanent
          ? tr("fileManager.thisCanTBeUndone")
          : tr("fileManager.youCanRestoreItFrom"),
        confirmLabel: permanent
          ? tr("fileManager.delete2")
          : tr("fileManager.moveToTrash"),
      }))
    ) {
      return;
    }
    setBusy(tr("fileManager.deleting"));
    try {
      await backend.remove(entries, permanent);
    } catch (e) {
      if (e instanceof TrashUnavailableError) {
        const ok = await confirm({
          title: tr("fileManager.deleteForGood"),
          description: tr("fileManager.deleteItForGoodInstead", {
            message: e.message,
          }),
          confirmLabel: tr("fileManager.delete2"),
        });
        if (ok) {
          await backend
            .remove(entries, true)
            .catch((err) =>
              toast.error(toUserMessage(err, tr("fileManager.deleteFailed"))),
            );
        }
      } else {
        toast.error(toUserMessage(e, tr("fileManager.deleteFailed")));
      }
    } finally {
      setBusy(null);
      refresh();
    }
  };

  const relocate = async (
    mode: "copy" | "move",
    entries: FileEntry[],
    dir: string,
  ) => {
    if (!backend) return;
    const ok = await run(
      tr(mode === "copy" ? "fileManager.copy" : "fileManager.move"),
      async () => {
        for (const entry of entries) {
          if (mode === "copy") await backend.copy(entry.path, dir);
          else await backend.move(entry.path, dir);
        }
      },
    );
    if (ok) {
      toast.success(
        tr(
          mode === "copy" ? "fileManager.copiedWhat" : "fileManager.movedWhat",
          { what: what(entries) },
        ),
      );
    }
    refresh();
  };

  const submitName = async (d: NameDialog, value: string) => {
    if (!d || !backend) return;
    const name = value.trim();
    if (d.kind === "newFolder")
      await run(tr("fileManager.newFolder"), () => backend.mkdir(path, name));
    else if (d.kind === "newFile")
      await run(tr("fileManager.newFile"), () =>
        backend.createFile(path, name),
      );
    else if (d.kind === "rename")
      await run(tr("fileManager.rename"), () =>
        backend.rename(d.entry.path, name),
      );
    else if (d.kind === "link" && backend.symlink) {
      const link = backend.symlink;
      await run(tr("fileManager.newLink"), () =>
        link(`${path.replace(/\/$/, "")}/${name}`, d.entry.path),
      );
    }
    refresh();
  };

  return { removeEntries, relocate, submitName };
}
