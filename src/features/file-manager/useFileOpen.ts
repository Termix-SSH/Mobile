import { useEffect, useState } from "react";
import { t as tr } from "@/i18n";
import { SHOWCASE } from "@/showcase/enabled";
import { onShowcaseRequest } from "@/showcase/requests";
import type { useConfirm } from "@/ui";
import { deviceWord } from "@/utils/device-word";
import { EDITOR_HARD_LIMIT, openPlan } from "./actions";
import type { FileBackend, FileEntry } from "./backend/types";
import { previewKind, type PreviewKind } from "./PreviewView";
import { openWith, previewTarget, shareFile } from "./transfers/device";
import type { Run } from "./useBusy";
import { isTextFile } from "./utils/fileUtils";

/** What a tap on a file does: the editor, a preview, or another app. */
export function useFileOpen({
  backend,
  files,
  selecting,
  toggle,
  load,
  download,
  confirm,
  run,
  setBusy,
}: {
  backend: FileBackend | null;
  files: FileEntry[];
  selecting: boolean;
  toggle: (entry: FileEntry) => void;
  load: (path: string) => Promise<void>;
  download: (entries: FileEntry[]) => Promise<void>;
  confirm: ReturnType<typeof useConfirm>;
  run: Run;
  setBusy: (label: string | null) => void;
}) {
  const [editor, setEditor] = useState<{
    entry: FileEntry;
    text: string;
  } | null>(null);
  const [preview, setPreview] = useState<{
    name: string;
    localPath: string;
    kind: PreviewKind;
  } | null>(null);

  /** Fetches one file to the cache, for share, open with and previews. */
  const fetchToCache = async (entry: FileEntry) => {
    const local = previewTarget(entry.name);
    setBusy(tr("fileManager.getting", { name: entry.name }));
    try {
      await backend!.download(entry.path, local);
      return local;
    } finally {
      setBusy(null);
    }
  };

  const shareEntry = (entry: FileEntry) =>
    run(tr("fileManager.share"), async () =>
      shareFile(await fetchToCache(entry), entry.name),
    );

  const openWithEntry = (entry: FileEntry) =>
    run(tr("fileManager.open"), async () =>
      openWith(await fetchToCache(entry), entry.name),
    );

  const openText = async (entry: FileEntry, ask: boolean) => {
    if (
      ask &&
      !(await confirm({
        title: tr("fileManager.openALargeFile"),
        description: tr("fileManager.isBigForAEditor", {
          name: entry.name,
          deviceWord,
        }),
        confirmLabel: tr("fileManager.open"),
        destructive: false,
      }))
    ) {
      return;
    }
    await run(tr("fileManager.open"), async () => {
      const res = await backend!.readText(entry.path, EDITOR_HARD_LIMIT);
      if (res.text == null) {
        if (
          await confirm({
            title: tr("fileManager.thisLooksLikeABinary"),
            description: tr("fileManager.openItInAnotherApp"),
            confirmLabel: tr("fileManager.openWith"),
            destructive: false,
          })
        ) {
          await openWith(await fetchToCache(entry), entry.name);
        }
        return;
      }
      setEditor({ entry, text: res.text });
    });
  };

  const open = async (entry: FileEntry) => {
    if (selecting) {
      toggle(entry);
      return;
    }
    let target = entry;
    if (entry.type === "link" && entry.targetType == null && backend) {
      target = {
        ...entry,
        ...(await backend.stat(entry.path).catch(() => entry)),
      };
    }
    const kind = previewKind(target.name);
    const plan = openPlan(target, isTextFile(target.name), !!kind);
    switch (plan.kind) {
      case "folder":
        return load(target.path);
      case "text":
        return openText(target, plan.ask);
      case "preview":
        return run(tr("fileManager.open"), async () => {
          const local = await fetchToCache(target);
          setPreview({ name: target.name, localPath: local, kind: kind! });
        });
      case "tooBig":
        if (
          await confirm({
            title: tr("fileManager.tooBigForTheEditor"),
            description: tr("fileManager.isOver10MbDownload", {
              name: target.name,
            }),
            confirmLabel: tr("fileManager.download"),
            destructive: false,
          })
        ) {
          await download([target]);
        }
        return;
      case "other":
        return openWithEntry(target);
    }
  };

  useEffect(() => {
    if (!SHOWCASE) return;
    return onShowcaseRequest("openFile", (name) => {
      const entry = files.find((f) => f.name === name);
      if (entry) void open(entry);
    });
  });

  return {
    editor,
    setEditor,
    preview,
    setPreview,
    open,
    shareEntry,
    openWithEntry,
  };
}
