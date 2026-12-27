import { useCallback, useEffect, useRef, useState } from "react";
import { toUserMessage } from "@/core/errors";
import { t as tr } from "@/i18n";
import type { FileBackend, FileEntry } from "./backend/types";
import { recordPath, type PathHistory } from "./path-history";
import { getFileSettings } from "./settings";

export const NO_HISTORY: PathHistory = { frequent: [], recent: [] };

/** The folder on screen and what is in it. */
export function useDirectory({
  backend,
  defaultPath,
  followPath,
  historyKey,
  onListed,
}: {
  backend: FileBackend | null;
  defaultPath: string | undefined;
  followPath: string | null | undefined;
  historyKey: string | undefined;
  /** A folder was listed, so what was picked in the last one is gone. */
  onListed: () => void;
}) {
  const [path, setPath] = useState<string>("");
  const [files, setFiles] = useState<FileEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [home, setHome] = useState<string | null>(null);
  const [history, setHistory] = useState<PathHistory>(NO_HISTORY);
  const pathRef = useRef(path);
  pathRef.current = path;

  const load = useCallback(
    async (target: string, b: FileBackend | null = backend) => {
      if (!b) return;
      setLoading(true);
      setListError(null);
      try {
        const res = await b.list(target);
        setFiles(res.files);
        setPath(res.path);
        if (historyKey) {
          void recordPath(
            historyKey,
            res.path,
            getFileSettings().companionHistorySize,
          ).then(setHistory);
        }
        onListed();
      } catch (e) {
        setListError(
          toUserMessage(e, tr("fileManager.couldNotOpenThisFolder")),
        );
        if (!pathRef.current) setPath(target);
      } finally {
        setLoading(false);
      }
    },
    [backend, historyKey, onListed],
  );

  // Open the start folder once connected: the followed one, the host's default, then home.
  useEffect(() => {
    if (!backend) return;
    let alive = true;
    void (async () => {
      const homePath = backend.home().catch(() => "/");
      void homePath.then((p) => alive && setHome(p));
      const start =
        followPath ||
        (defaultPath && defaultPath !== "/" ? defaultPath : "") ||
        (await homePath);
      if (alive) await load(start, backend);
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [backend]);

  useEffect(() => {
    if (backend && followPath && followPath !== pathRef.current) {
      void load(followPath);
    }
  }, [followPath, backend, load]);

  // One reload for a batch of changes.
  const refreshSoon = useRef<ReturnType<typeof setTimeout> | null>(null);
  const refresh = useCallback(() => {
    if (refreshSoon.current) clearTimeout(refreshSoon.current);
    refreshSoon.current = setTimeout(() => {
      if (pathRef.current) void load(pathRef.current);
    }, 400);
  }, [load]);

  return {
    path,
    pathRef,
    files,
    loading,
    listError,
    home,
    history,
    setHistory,
    load,
    refresh,
  };
}
