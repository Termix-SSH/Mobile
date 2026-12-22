import { useCallback, useEffect, useMemo, type RefObject } from "react";
import * as DocumentPicker from "expo-document-picker";
import { toUserMessage } from "@/core/errors";
import { transferActivity } from "@/core/transfers";
import { t as tr } from "@/i18n";
import type { SSHHost } from "@/types";
import { toast } from "@/utils/toast";
import { walkFolder } from "./actions";
import { toLocalPath } from "./backend/paths";
import type { FileBackend, FileEntry } from "./backend/types";
import { isFolderLike } from "./list/FileRow";
import { getFileSettings } from "./settings";
import {
  canSaveToFolder,
  downloadsDir,
  localTarget,
  saveToFolder,
} from "./transfers/device";
import { TransferManager, type TransferInput } from "./transfers/manager";
import { summarize, type Transfer } from "./transfers/queue";
import { useTransfers } from "./transfers/TransfersPanel";
import type { Run } from "./useBusy";

/** The uploads and downloads of one connection. */
export function useFileTransfers({
  backend,
  host,
  sessionId,
  pathRef,
  refresh,
  run,
}: {
  backend: FileBackend | null;
  host: SSHHost;
  sessionId: string | undefined;
  pathRef: RefObject<string>;
  refresh: () => void;
  run: Run;
}) {
  // One transfer queue per connection.
  const manager = useMemo(
    () =>
      backend
        ? new TransferManager(backend, {
            concurrency: () => getFileSettings().transferConcurrency,
            onUploaded: () => refresh(),
            onDownloaded: async (t: Transfer) => {
              if (!canSaveToFolder) return;
              try {
                await saveToFolder([
                  { path: t.localPath, relative: t.relative ?? [] },
                ]);
              } catch (e) {
                toast.error(
                  toUserMessage(e, tr("fileManager.couldNotSaveToThe")),
                );
              }
            },
          })
        : null,
    [backend, refresh],
  );
  const transfers = useTransfers(manager);
  const transferSum = summarize(transfers);

  useEffect(() => () => manager?.cancelAll(), [manager]);
  useEffect(() => {
    if (!manager || !sessionId) return;
    return transferActivity.register({
      sessionId,
      hostName: host.name || host.ip,
      subscribe: manager.subscribe,
      read: () => summarize(manager.getSnapshot()),
      cancel: () => manager.cancelAll(),
      clear: () => manager.clear(),
    });
  }, [manager, sessionId, host.name, host.ip]);

  const queueUploads = useCallback(
    (items: { path: string; name: string }[], dir = pathRef.current) => {
      if (!manager || !dir) return;
      manager.add(
        items.map((item): TransferInput => ({
          kind: "upload",
          name: item.name,
          remotePath: dir,
          localPath: toLocalPath(item.path),
          total: -1,
        })),
      );
    },
    [manager, pathRef],
  );

  const pickUploads = async () => {
    const result = await DocumentPicker.getDocumentAsync({
      multiple: true,
      copyToCacheDirectory: true,
    });
    if (result.canceled) return;
    queueUploads(result.assets.map((a) => ({ path: a.uri, name: a.name })));
  };

  const download = async (entries: FileEntry[]) => {
    if (!manager) return;
    const reserved = new Set<string>();
    const inputs: TransferInput[] = [];
    await run(tr("fileManager.download"), async () => {
      for (const entry of entries) {
        if (isFolderLike(entry)) {
          const walked = await walkFolder(backend!, entry);
          for (const w of walked) {
            const dir = downloadsDir(host.name, ...w.relative);
            inputs.push({
              kind: "download",
              name: w.entry.name,
              remotePath: w.entry.path,
              localPath: localTarget(dir, w.entry.name, reserved),
              total: w.entry.size,
              group: entry.path,
              relative: w.relative,
            });
          }
        } else {
          inputs.push({
            kind: "download",
            name: entry.name,
            remotePath: entry.path,
            localPath: localTarget(
              downloadsDir(host.name),
              entry.name,
              reserved,
            ),
            total: entry.size,
          });
        }
      }
    });
    if (!inputs.length) return;
    manager.add(inputs);
  };

  return { manager, transferSum, queueUploads, pickUploads, download };
}
