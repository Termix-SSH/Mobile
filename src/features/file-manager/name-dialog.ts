import { t as tr } from "@/i18n";
import type { FileEntry } from "./backend/types";

/** A sheet that asks for one name. */
export type NameDialog =
  | { kind: "newFolder" }
  | { kind: "newFile" }
  | { kind: "rename"; entry: FileEntry }
  | { kind: "link"; entry: FileEntry }
  | null;

/** What the sheet says. `path` is the folder on screen. */
export function nameDialogCopy(dialog: NameDialog, path: string) {
  return {
    title:
      dialog?.kind === "newFolder"
        ? tr("fileManager.newFolder")
        : dialog?.kind === "newFile"
          ? tr("fileManager.newFile")
          : dialog?.kind === "rename"
            ? tr("fileManager.rename2", { name: dialog.entry.name })
            : tr("fileManager.newLink"),
    description:
      dialog?.kind === "link"
        ? tr("fileManager.aLinkInThatPoints", {
            path,
            path2: dialog.entry.path,
          })
        : undefined,
    defaultValue:
      dialog?.kind === "rename"
        ? dialog.entry.name
        : dialog?.kind === "link"
          ? `${dialog.entry.name}-link`
          : "",
    confirmLabel:
      dialog?.kind === "rename"
        ? tr("fileManager.rename")
        : tr("fileManager.create"),
  };
}
