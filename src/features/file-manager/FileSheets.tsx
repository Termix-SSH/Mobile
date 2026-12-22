import { ContextMenu, PromptSheet, Sheet, type MenuItem } from "@/ui";
import { t as tr } from "@/i18n";
import { validName } from "./actions";
import type { FileBackend, FileEntry } from "./backend/types";
import { DestinationPicker } from "./DestinationPicker";
import { FileViewer } from "./FileViewer";
import { nameDialogCopy, type NameDialog } from "./name-dialog";
import { PermissionsDialog } from "./PermissionsDialog";
import { PreviewView } from "./PreviewView";
import { PropertiesView } from "./PropertiesView";
import { openWith } from "./transfers/device";
import type { TransferManager } from "./transfers/manager";
import { TransfersPanel } from "./transfers/TransfersPanel";
import { TrashView } from "./TrashView";
import type { useFileOpen } from "./useFileOpen";
import { modeText } from "./utils/fileUtils";

export type Pick = { mode: "move" | "copy"; entries: FileEntry[] } | null;

/** Everything that opens over the file list. */
export function FileSheets({
  backend,
  path,
  menuAt,
  menuItems,
  onCloseMenu,
  placesOpen,
  places,
  onClosePlaces,
  dialog,
  onSubmitName,
  onCancelName,
  perms,
  onClosePerms,
  onApplyPerms,
  props,
  onCloseProps,
  onPermissions,
  trashOpen,
  onCloseTrash,
  onRestored,
  manager,
  transfersOpen,
  onCloseTransfers,
  pick,
  onClosePick,
  onPick,
  files,
}: {
  backend: FileBackend;
  path: string;
  menuAt: { x: number; y: number } | null;
  menuItems: MenuItem[];
  onCloseMenu: () => void;
  placesOpen: boolean;
  places: React.ReactNode;
  onClosePlaces: () => void;
  dialog: NameDialog;
  onSubmitName: (name: string) => void;
  onCancelName: () => void;
  perms: FileEntry | null;
  onClosePerms: () => void;
  onApplyPerms: (octal: string) => void;
  props: FileEntry | null;
  onCloseProps: () => void;
  onPermissions: (entry: FileEntry) => void;
  trashOpen: boolean;
  onCloseTrash: () => void;
  onRestored: () => void;
  manager: TransferManager | null;
  transfersOpen: boolean;
  onCloseTransfers: () => void;
  pick: Pick;
  onClosePick: () => void;
  onPick: (dir: string) => void;
  /** The file open in the editor or the preview. */
  files: ReturnType<typeof useFileOpen>;
}) {
  const { editor, setEditor, preview, setPreview } = files;
  const name = nameDialogCopy(dialog, path);
  return (
    <>
      <ContextMenu at={menuAt} items={menuItems} onClose={onCloseMenu} />

      <Sheet
        visible={placesOpen}
        onClose={onClosePlaces}
        title={tr("fileManager.places.places")}
        scroll
      >
        {places}
      </Sheet>

      <PromptSheet
        visible={!!dialog}
        title={name.title}
        description={name.description}
        placeholder={tr("fileManager.name")}
        defaultValue={name.defaultValue}
        confirmLabel={name.confirmLabel}
        validate={validName}
        onSubmit={onSubmitName}
        onCancel={onCancelName}
      />

      <PermissionsDialog
        visible={!!perms}
        fileName={perms?.name ?? ""}
        permissions={perms ? modeText(perms.mode).octal : undefined}
        onClose={onClosePerms}
        onApply={onApplyPerms}
      />

      <PropertiesView
        open={!!props}
        entry={props}
        backend={backend}
        onClose={onCloseProps}
        onPermissions={onPermissions}
      />

      {backend.trash ? (
        <TrashView
          visible={trashOpen}
          trash={backend.trash}
          onClose={onCloseTrash}
          onRestored={onRestored}
        />
      ) : null}

      {manager ? (
        <TransfersPanel
          open={transfersOpen}
          manager={manager}
          onClose={onCloseTransfers}
          onOpen={(t) => void openWith(t.localPath, t.name).catch(() => {})}
        />
      ) : null}

      <DestinationPicker
        open={!!pick}
        title={
          pick?.mode === "copy"
            ? tr("fileManager.copyTo")
            : tr("fileManager.moveTo")
        }
        confirmLabel={
          pick?.mode === "copy"
            ? tr("fileManager.copyHere")
            : tr("fileManager.moveHere")
        }
        backend={backend}
        startPath={path || "/"}
        onClose={onClosePick}
        onPick={onPick}
      />

      {editor ? (
        <FileViewer
          open
          name={editor.entry.name}
          path={editor.entry.path}
          text={editor.text}
          onClose={() => setEditor(null)}
          onSave={(text) => backend.writeText(editor.entry.path, text)}
        />
      ) : null}

      {preview ? (
        <PreviewView
          open
          name={preview.name}
          localPath={preview.localPath}
          kind={preview.kind}
          onClose={() => setPreview(null)}
        />
      ) : null}
    </>
  );
}
