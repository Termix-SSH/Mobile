import { useCallback, useEffect, useState } from "react";
import { useRepositories } from "@/core/data/hooks";
import type { Snippet, SnippetFolder, SSHHost } from "@/types";
import { useConfirm } from "@/ui";
import { isSshActive } from "@/utils/hosts";
import { toast } from "@/utils/toast";
import { publishSnippetSnapshot } from "@/widgets";
import { t } from "@/i18n";
import { toUserMessage } from "@/core/errors";

/** The snippets and folders on screen, and what can be done to them. */
export function useSnippetLibrary() {
  const confirm = useConfirm();
  const repos = useRepositories();
  const [hostList, setHostList] = useState<SSHHost[]>([]);
  const [folderBusy, setFolderBusy] = useState(false);
  const [snippets, setSnippets] = useState<Snippet[]>([]);
  const [folders, setFolders] = useState<SnippetFolder[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const load = useCallback(async () => {
    try {
      const [s, f] = await Promise.all([
        repos.snippets.list(),
        repos.snippetFolders.list().catch(() => []),
      ]);
      setLoadFailed(false);
      const ordered = Array.isArray(s)
        ? s.sort((a: Snippet, b: Snippet) => (a.order ?? 0) - (b.order ?? 0))
        : [];
      setSnippets(ordered);
      setFolders(Array.isArray(f) ? f : []);
      // Mirror the list onto the home-screen Snippets widget.
      void publishSnippetSnapshot(ordered);
    } catch {
      setLoadFailed(true);
      toast.error(t("settings.snippets.failedToLoadSnippets"));
    }
  }, [repos]);

  useEffect(() => {
    const loadHosts = () =>
      repos.hosts
        .list()
        .then((list) =>
          setHostList(list.filter((h) => isSshActive(h) && !h.shared)),
        )
        .catch(() => {});
    void loadHosts();
    const stopHosts = repos.hosts.subscribe(() => void loadHosts());
    load().finally(() => setLoading(false));
    const reload = () => void load();
    const stops = [
      repos.snippets.subscribe(reload),
      repos.snippetFolders.subscribe(reload),
    ];
    return () => {
      stopHosts();
      stops.forEach((stop) => stop());
    };
  }, [load, repos]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const deleteSnippet = async (snippet: Snippet, onRemoved: () => void) => {
    const ok = await confirm({
      title: t("settings.snippets.deleteSnippet"),
      description: t("settings.snippets.deleteThisCannotBeUndone", {
        name: snippet.name,
      }),
      confirmLabel: t("settings.snippets.delete2"),
    });
    if (!ok) return;
    try {
      await repos.snippets.remove(snippet.id);
      toast.success(t("settings.snippets.snippetDeleted"));
      onRemoved();
      await load();
    } catch {
      toast.error(t("settings.snippets.failedToDeleteSnippet"));
    }
  };

  const createFolder = async (value: string, onCreated: () => void) => {
    setFolderBusy(true);
    try {
      await repos.snippetFolders.create({ name: value.trim() });
      toast.success(t("settings.snippets.folderCreated"));
      onCreated();
      await load();
    } catch {
      toast.error(t("settings.snippets.failedToCreateFolder"));
    } finally {
      setFolderBusy(false);
    }
  };

  const deleteFolder = async (name: string) => {
    const ok = await confirm({
      title: t("settings.snippets.deleteFolder2"),
      description: t("settings.snippets.deleteSnippetsInThisFolder", { name }),
      confirmLabel: t("settings.snippets.delete2"),
    });
    if (!ok) return;
    try {
      await repos.snippetFolders.remove(name);
      toast.success(t("settings.snippets.folderDeleted"));
      await load();
    } catch {
      toast.error(t("settings.snippets.failedToDeleteFolder"));
    }
  };

  const renameFolder = async (
    oldName: string | null,
    value: string,
    onDone: () => void,
  ) => {
    const newName = value.trim();
    if (!oldName || !newName || newName === oldName) {
      onDone();
      return;
    }
    setFolderBusy(true);
    try {
      await repos.snippetFolders.rename(oldName, newName);
      onDone();
      await load();
      toast.success(t("settings.snippets.folderRenamed"));
    } catch (e: any) {
      toast.error(
        toUserMessage(e, t("settings.snippets.failedToRenameFolder")),
      );
    } finally {
      setFolderBusy(false);
    }
  };

  // Reordering is persisted per folder, matching how the backend stores order.
  const moveSnippet = async (list: Snippet[], index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= list.length) return;

    const reordered = [...list];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(target, 0, moved);

    const orderById = new Map(reordered.map((sn, i) => [sn.id, i]));
    setSnippets((prev) =>
      [...prev]
        .map((sn) =>
          orderById.has(sn.id)
            ? { ...sn, order: orderById.get(sn.id) as number }
            : sn,
        )
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    );

    try {
      await repos.snippets.reorder(
        reordered.map((sn, i) => ({
          id: sn.id,
          order: i,
          folder: sn.folder ?? undefined,
        })),
      );
    } catch {
      toast.error(t("settings.snippets.failedToSaveOrder"));
      load();
    }
  };

  return {
    snippets,
    folders,
    hostList,
    loading,
    loadFailed,
    refreshing,
    folderBusy,
    load,
    onRefresh,
    deleteSnippet,
    createFolder,
    deleteFolder,
    renameFolder,
    moveSnippet,
  };
}
