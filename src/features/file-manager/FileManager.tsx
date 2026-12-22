import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { ScrollView, View, type LayoutChangeEvent } from "react-native";
import * as Clipboard from "expo-clipboard";
import * as DocumentPicker from "expo-document-picker";
import {
  ArrowSwitchIcon,
  BookmarkIcon,
  CheckboxIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  CopyIcon,
  DiffIcon,
  DownloadIcon,
  EyeClosedIcon,
  EyeIcon,
  FileAddedIcon,
  FileDirectoryIcon,
  FileMovedIcon,
  InfoIcon,
  LinkExternalIcon,
  LinkIcon,
  LockIcon,
  PasteIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  ShareAndroidIcon,
  SyncIcon,
  TrashIcon,
  UploadIcon,
  XIcon,
} from "@/ui/icons";
import {
  ActionRow,
  ContextMenu,
  EmptyState,
  IconButton,
  LoadingState,
  MenuButton,
  Notice,
  Pane,
  PromptSheet,
  SearchBox,
  Sheet,
  Surface,
  TableHead,
  Text,
  ToolRow,
  useConfirm,
  type MenuItem,
} from "@/ui";
import { SIZES, SPACE } from "@/constants/tokens";
import { toUserMessage } from "@/core/errors";
import { transferActivity } from "@/core/transfers";
import type { ConnectionOrigin } from "@/core/transport";
import { ConnectionError } from "@/screens/sessions/shared";
import { TransferLine } from "@/screens/shell/TransferLine";
import type { SSHHost } from "@/types";
import { toast } from "@/utils/toast";
import {
  EDITOR_HARD_LIMIT,
  openPlan,
  validName,
  visibleFiles,
  walkFolder,
} from "./actions";
import { remoteName, toLocalPath } from "./backend/paths";
import { TrashUnavailableError } from "./backend/sftp";
import type { FileBackend, FileEntry } from "./backend/types";
import { RelayConnector } from "./connection/RelayConnector";
import { useFileBackend } from "./connection/useFileBackend";
import { DestinationPicker } from "./DestinationPicker";
import { FileViewer } from "./FileViewer";
import { Breadcrumbs } from "./list/Breadcrumbs";
import { FileList } from "./list/FileList";
import { FILE_COLUMNS, isFolderLike } from "./list/FileRow";
import { clearPaths, recordPath, type PathHistory } from "./path-history";
import { PermissionsDialog } from "./PermissionsDialog";
import { PreviewView, previewKind, type PreviewKind } from "./PreviewView";
import { PlacesList } from "./PlacesList";
import { PropertiesView } from "./PropertiesView";
import {
  getFileSettings,
  updateFileSettings,
  useFileSettings,
} from "./settings";
import { TrashView } from "./TrashView";
import {
  canSaveToFolder,
  downloadsDir,
  localTarget,
  openWith,
  previewTarget,
  saveToFolder,
  shareFile,
} from "./transfers/device";
import { TransferManager, type TransferInput } from "./transfers/manager";
import { summarize, type Transfer } from "./transfers/queue";
import { TransfersPanel, useTransfers } from "./transfers/TransfersPanel";
import {
  isTextFile,
  modeText,
  sortEntries,
  type SortBy,
} from "./utils/fileUtils";
import { useDebouncedValue, useStableCallback } from "@/utils/hooks";
import { deviceWord } from "@/utils/device-word";
import { SHOWCASE } from "@/showcase/enabled";
import { onShowcaseRequest } from "@/showcase/requests";
import { t as tr } from "@/i18n";

export interface FileManagerHandle {
  /** The folder on screen. */
  currentPath: () => string;
  /** Opens a folder, like the terminal's when following it. */
  navigate: (path: string) => void;
  /** Queues phone files to upload into the folder on screen. */
  uploadLocal: (files: { path: string; name: string }[]) => void;
  /** Transfers still running or waiting. They stop when this unmounts. */
  activeTransfers: () => number;
  /** Home and the folders used before. */
  openPlaces: () => void;
}

type Dialog =
  | { kind: "newFolder" }
  | { kind: "newFile" }
  | { kind: "rename"; entry: FileEntry }
  | { kind: "link"; entry: FileEntry }
  | null;

type Pick = { mode: "move" | "copy"; entries: FileEntry[] } | null;

/** Wide enough for the places at the left and the columns. */
const WIDE = 700;
const NO_HISTORY: PathHistory = { frequent: [], recent: [] };

/**
 * The files of one host, over the phone's SFTP or the server's File Manager.
 * `followPath` moves it to that folder when it changes (the files panel).
 */
export const FileManager = forwardRef<
  FileManagerHandle,
  {
    host: SSHHost;
    type: string;
    isVisible: boolean;
    origin?: ConnectionOrigin;
    followPath?: string | null;
    /** Remembers the folders opened under this name. */
    historyKey?: string;
    /** A row of tools of its own above the path. */
    tools?: React.ReactNode;
    onClose?: () => void;
    /** The tab it is in, so the shell can point at its transfers. */
    sessionId?: string;
  }
>(function FileManager(
  {
    host,
    type,
    isVisible,
    origin,
    followPath,
    historyKey,
    tools,
    onClose,
    sessionId,
  },
  ref,
) {
  const confirm = useConfirm();
  const settings = useFileSettings();
  const conn = useFileBackend(host, type, isVisible, origin);
  const backend = conn.state.phase === "ready" ? conn.state.backend : null;

  const [path, setPath] = useState<string>("");
  const [files, setFiles] = useState<FileEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  // Each keystroke would sort a big folder again.
  const searchText = useDebouncedValue(query, 150);
  const [searching, setSearching] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [clipboard, setClipboard] = useState<{
    mode: "copy" | "move";
    entries: FileEntry[];
  } | null>(null);
  const [menu, setMenu] = useState<{
    entry: FileEntry;
    at: { x: number; y: number };
  } | null>(null);
  const [wide, setWide] = useState(false);
  const [home, setHome] = useState<string | null>(null);
  const [history, setHistory] = useState<PathHistory>(NO_HISTORY);
  const [placesOpen, setPlacesOpen] = useState(false);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [perms, setPerms] = useState<FileEntry | null>(null);
  const [props, setProps] = useState<FileEntry | null>(null);
  const [trashOpen, setTrashOpen] = useState(false);
  const [transfersOpen, setTransfersOpen] = useState(false);
  const [pick, setPick] = useState<Pick>(null);
  const [editor, setEditor] = useState<{
    entry: FileEntry;
    text: string;
  } | null>(null);
  const [preview, setPreview] = useState<{
    name: string;
    localPath: string;
    kind: PreviewKind;
  } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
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
        setSelected(new Set());
        setSelecting(false);
      } catch (e) {
        setListError(
          toUserMessage(e, tr("fileManager.couldNotOpenThisFolder")),
        );
        if (!pathRef.current) setPath(target);
      } finally {
        setLoading(false);
      }
    },
    [backend, historyKey],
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
        (host.defaultPath && host.defaultPath !== "/"
          ? host.defaultPath
          : "") ||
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

  const refreshSoon = useRef<ReturnType<typeof setTimeout> | null>(null);
  const refresh = useCallback(() => {
    if (refreshSoon.current) clearTimeout(refreshSoon.current);
    refreshSoon.current = setTimeout(() => {
      if (pathRef.current) void load(pathRef.current);
    }, 400);
  }, [load]);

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

  const shown = useMemo(
    () =>
      sortEntries(
        visibleFiles(files, searchText, settings.showHidden),
        settings.sortBy,
        settings.sortOrder,
      ),
    [
      files,
      searchText,
      settings.showHidden,
      settings.sortBy,
      settings.sortOrder,
    ],
  );

  const run = async (label: string, fn: () => Promise<unknown>) => {
    setBusy(label);
    try {
      await fn();
      return true;
    } catch (e) {
      toast.error(toUserMessage(e, tr("fileManager.failed", { label })));
      return false;
    } finally {
      setBusy(null);
    }
  };

  // Transfers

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
    [manager],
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

  // Opening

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

  // Changes

  const removeEntries = async (entries: FileEntry[]) => {
    if (!backend || !entries.length) return;
    const what =
      entries.length === 1
        ? entries[0].name
        : tr("fileManager.itemCount", { count: entries.length });
    const permanent = !backend.trash;
    if (
      (permanent || settings.confirmBeforeTrash) &&
      !(await confirm({
        title: permanent
          ? tr("fileManager.delete", { what })
          : tr("fileManager.moveToTheTrash", { what }),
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
          {
            what:
              entries.length === 1
                ? entries[0].name
                : tr("fileManager.itemCount", { count: entries.length }),
          },
        ),
      );
    }
    refresh();
  };

  const submitDialog = async (value: string) => {
    const d = dialog;
    setDialog(null);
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

  // Selection

  const toggle = (entry: FileEntry) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(entry.path)) next.delete(entry.path);
      else next.add(entry.path);
      return next;
    });

  const selectedEntries = () => files.filter((f) => selected.has(f.path));

  const endSelect = () => {
    setSelecting(false);
    setSelected(new Set());
  };

  // Stable, so the memoized rows only re-render when their own file changes.
  const onRefreshList = useStableCallback(() => void load(pathRef.current));
  const onPressRow = useStableCallback((f: FileEntry) => void open(f));
  const onMenuRow = useStableCallback(
    (entry: FileEntry, at: { x: number; y: number }) => setMenu({ entry, at }),
  );

  const onLayout = (e: LayoutChangeEvent) =>
    setWide(e.nativeEvent.layout.width >= WIDE);

  useImperativeHandle(ref, () => ({
    currentPath: () => pathRef.current,
    navigate: (p) => void load(p),
    uploadLocal: (items) => queueUploads(items),
    activeTransfers: () => transferSum.active,
    openPlaces: () => setPlacesOpen(true),
  }));

  // Connection states

  if (conn.state.phase !== "ready") {
    if (conn.state.phase === "failed") {
      return (
        <ConnectionError
          failure={conn.state.failure}
          switchTo={conn.state.fix}
          onRetry={() => void conn.retry()}
          onSwitch={(o) => conn.switchOrigin(o)}
          onClose={onClose}
        />
      );
    }
    return (
      <Surface className="flex-1 items-center justify-center">
        <LoadingState
          label={
            conn.state.phase === "relay"
              ? tr("fileManager.connectingThroughTheServer")
              : conn.state.phase === "connecting" && conn.state.via === "local"
                ? tr("fileManager.connectingFromThis", { deviceWord })
                : tr("fileManager.connecting")
          }
        />
        {conn.state.phase === "relay" ? (
          <RelayConnector
            host={conn.state.host}
            onReady={conn.relayReady}
            onStatus={(s) => s.failure && conn.relayFailed(s.failure)}
          />
        ) : null}
      </Surface>
    );
  }

  const b = conn.state.backend;
  // The same column again turns the order around.
  const sortBy = (by: SortBy) =>
    void updateFileSettings({
      sortBy: by,
      sortOrder:
        settings.sortBy === by && settings.sortOrder === "asc" ? "desc" : "asc",
    });

  const itemMenu = (entry: FileEntry): MenuItem[] => {
    const folder = isFolderLike(entry);
    const items: (MenuItem | false)[] = [
      {
        id: "open",
        icon: EyeIcon,
        label:
          !folder && isTextFile(entry.name)
            ? tr("fileManager.edit")
            : tr("fileManager.open"),
        onPress: () => void open(entry),
      },
      !folder && {
        id: "openWith",
        icon: LinkExternalIcon,
        label: tr("fileManager.openWith"),
        onPress: () => void openWithEntry(entry),
      },
      {
        id: "download",
        icon: DownloadIcon,
        label: folder
          ? tr("fileManager.downloadFolder")
          : tr("fileManager.download"),
        onPress: () => void download([entry]),
      },
      !folder && {
        id: "share",
        icon: ShareAndroidIcon,
        label: tr("fileManager.share"),
        onPress: () => void shareEntry(entry),
      },
      {
        id: "select",
        icon: CheckboxIcon,
        label: tr("fileManager.select"),
        onPress: () => {
          setSelecting(true);
          setSelected(new Set([entry.path]));
        },
      },
      {
        id: "rename",
        separated: true,
        icon: PencilIcon,
        label: tr("fileManager.rename"),
        onPress: () => setDialog({ kind: "rename", entry }),
      },
      {
        id: "copy",
        icon: CopyIcon,
        label: tr("fileManager.copyTo"),
        onPress: () => setPick({ mode: "copy", entries: [entry] }),
      },
      {
        id: "move",
        icon: FileMovedIcon,
        label: tr("fileManager.moveTo"),
        onPress: () => setPick({ mode: "move", entries: [entry] }),
      },
      {
        id: "cut",
        icon: DiffIcon,
        label: tr("fileManager.cut"),
        onPress: () => setClipboard({ mode: "move", entries: [entry] }),
      },
      {
        id: "clip",
        icon: CopyIcon,
        label: tr("fileManager.copy"),
        onPress: () => setClipboard({ mode: "copy", entries: [entry] }),
      },
      {
        id: "path",
        separated: true,
        icon: CopyIcon,
        label: tr("fileManager.copyPath"),
        onPress: () => {
          void Clipboard.setStringAsync(entry.path);
          toast.success(tr("fileManager.pathCopied"));
        },
      },
      !!b.symlink && {
        id: "link",
        icon: LinkIcon,
        label: tr("fileManager.makeALinkHere"),
        onPress: () => setDialog({ kind: "link", entry }),
      },
      {
        id: "perms",
        icon: LockIcon,
        label: tr("fileManager.permissions"),
        onPress: () => setPerms(entry),
      },
      {
        id: "props",
        icon: InfoIcon,
        label: tr("fileManager.properties"),
        onPress: () => setProps(entry),
      },
      {
        id: "delete",
        separated: true,
        icon: TrashIcon,
        label: b.trash
          ? tr("fileManager.moveToTrash")
          : tr("fileManager.delete2"),
        destructive: true,
        onPress: () => void removeEntries([entry]),
      },
    ];
    return items.filter((item) => item !== false);
  };

  const sortItem = (by: SortBy, label: string): MenuItem => ({
    id: `sort-${by}`,
    label,
    checked: settings.sortBy === by,
    icon:
      settings.sortBy !== by
        ? undefined
        : settings.sortOrder === "asc"
          ? ChevronUpIcon
          : ChevronDownIcon,
    onPress: () => sortBy(by),
  });

  const addMenu: MenuItem[] = [
    {
      id: "newFile",
      icon: FileAddedIcon,
      label: tr("fileManager.newFile"),
      onPress: () => setDialog({ kind: "newFile" }),
    },
    {
      id: "newFolder",
      icon: FileDirectoryIcon,
      label: tr("fileManager.newFolder"),
      onPress: () => setDialog({ kind: "newFolder" }),
    },
    {
      id: "upload",
      icon: UploadIcon,
      label: tr("fileManager.uploadFiles"),
      onPress: () => void pickUploads(),
    },
  ];

  const moreMenu: MenuItem[] = [
    ...(wide
      ? []
      : [
          {
            id: "places",
            icon: BookmarkIcon,
            label: tr("fileManager.places.places"),
            onPress: () => setPlacesOpen(true),
          },
        ]),
    {
      id: "refresh",
      icon: SyncIcon,
      label: tr("fileManager.refresh"),
      onPress: () => void load(path),
    },
    {
      id: "select",
      icon: CheckboxIcon,
      label: tr("fileManager.select"),
      onPress: () => setSelecting(true),
    },
    {
      id: "transfers",
      icon: ArrowSwitchIcon,
      label: tr("fileManager.transfers2"),
      onPress: () => setTransfersOpen(true),
    },
    ...(b.trash
      ? [
          {
            id: "trash",
            icon: TrashIcon,
            label: tr("fileManager.trash"),
            onPress: () => setTrashOpen(true),
          },
        ]
      : []),
    {
      id: "folderProps",
      icon: InfoIcon,
      label: tr("fileManager.folderProperties"),
      onPress: () =>
        setProps({
          name: remoteName(path),
          path,
          type: "directory",
          size: 0,
          mtime: null,
          mode: null,
        }),
    },
    {
      ...sortItem("name", tr("fileManager.sortByName")),
      separated: true,
    },
    sortItem("size", tr("fileManager.sortBySize")),
    sortItem("modified", tr("fileManager.sortByDate")),
    {
      id: "hidden",
      separated: true,
      icon: settings.showHidden ? EyeClosedIcon : EyeIcon,
      label: settings.showHidden
        ? tr("fileManager.hideHiddenFiles")
        : tr("fileManager.showHiddenFiles"),
      onPress: () =>
        void updateFileSettings({ showHidden: !settings.showHidden }),
    },
  ];

  const actionRow = selecting ? (
    <ToolRow
      start={
        <IconButton
          icon={XIcon}
          label={tr("fileManager.done")}
          onPress={endSelect}
        />
      }
      end={
        <>
          <IconButton
            icon={CheckboxIcon}
            label={tr("fileManager.selectAll")}
            onPress={() => setSelected(new Set(shown.map((f) => f.path)))}
          />
          <IconButton
            icon={DownloadIcon}
            label={tr("fileManager.download")}
            disabled={!selected.size}
            onPress={() => {
              void download(selectedEntries());
              endSelect();
            }}
          />
          <IconButton
            icon={CopyIcon}
            label={tr("fileManager.copyTo")}
            disabled={!selected.size}
            onPress={() =>
              setPick({ mode: "copy", entries: selectedEntries() })
            }
          />
          <IconButton
            icon={FileMovedIcon}
            label={tr("fileManager.moveTo")}
            disabled={!selected.size}
            onPress={() =>
              setPick({ mode: "move", entries: selectedEntries() })
            }
          />
          <IconButton
            icon={TrashIcon}
            label={tr("fileManager.delete2")}
            disabled={!selected.size}
            onPress={() => {
              const entries = selectedEntries();
              endSelect();
              void removeEntries(entries);
            }}
          />
        </>
      }
    >
      <Text weight="strong" className="text-normal">
        {tr("fileManager.selectedCount", { count: selected.size })}
      </Text>
    </ToolRow>
  ) : (
    <ActionRow
      fit
      end={
        searching ? (
          <IconButton
            icon={XIcon}
            label={tr("fileManager.closeSearch")}
            onPress={() => {
              setQuery("");
              setSearching(false);
            }}
          />
        ) : (
          <View className="-mr-2 flex-row items-center">
            {clipboard ? (
              <IconButton
                icon={PasteIcon}
                label={tr("fileManager.paste", {
                  count: clipboard.entries.length,
                })}
                active
                onPress={() => {
                  const c = clipboard;
                  setClipboard(null);
                  void relocate(c.mode, c.entries, path);
                }}
              />
            ) : null}
            <IconButton
              icon={SearchIcon}
              label={tr("fileManager.search")}
              onPress={() => setSearching(true)}
            />
            <MenuButton
              icon={PlusIcon}
              label={tr("fileManager.add")}
              items={addMenu}
            />
            <MenuButton label={tr("fileManager.more")} items={moreMenu} />
          </View>
        )
      }
    >
      {searching ? (
        <SearchBox
          autoFocus
          value={query}
          onChangeText={setQuery}
          placeholder={tr("fileManager.filterByName")}
          className="flex-1"
        />
      ) : (
        <Breadcrumbs path={path} onNavigate={(p) => void load(p)} />
      )}
    </ActionRow>
  );

  const places = (close?: () => void) => (
    <PlacesList
      path={path}
      home={home}
      start={host.defaultPath}
      history={history}
      onOpen={(p) => {
        close?.();
        void load(p);
      }}
      onTrash={
        b.trash
          ? () => {
              close?.();
              setTrashOpen(true);
            }
          : undefined
      }
      onClear={
        historyKey
          ? () => {
              setHistory(NO_HISTORY);
              void clearPaths(historyKey);
            }
          : undefined
      }
    />
  );

  return (
    <Surface testID="files" className="flex-1" onLayout={onLayout}>
      {tools ? <ToolRow>{tools}</ToolRow> : null}
      {actionRow}
      {busy ? <Notice busy>{busy}</Notice> : null}
      {listError ? <Notice tone="error">{listError}</Notice> : null}
      <View className="flex-1 flex-row">
        {wide ? (
          <Pane tone="frame" edge="right" style={{ width: SIZES.sidebar }}>
            <ScrollView className="flex-1">{places()}</ScrollView>
          </Pane>
        ) : null}
        <View className="min-w-0 flex-1">
          {wide ? (
            <TableHead
              columns={[
                { id: "name", label: tr("fileManager.name") },
                {
                  id: "size",
                  label: tr("fileManager.size"),
                  width: FILE_COLUMNS.size,
                },
                {
                  id: "modified",
                  label: tr("fileManager.date"),
                  width: FILE_COLUMNS.modified,
                },
                {
                  id: "mode",
                  label: tr("fileManager.permissions"),
                  width: FILE_COLUMNS.mode,
                  sorts: false,
                },
                {
                  id: "owner",
                  label: tr("fileManager.propertiesView.owner"),
                  width: FILE_COLUMNS.owner,
                  sorts: false,
                },
              ]}
              inset={{
                left: SPACE[3] + SIZES.icon + SPACE[2],
                right: SPACE[1] + SIZES.touch + SPACE[2],
              }}
              sort={{ by: settings.sortBy, order: settings.sortOrder }}
              onSort={(id) => sortBy(id as SortBy)}
            />
          ) : null}
          <FileList
            path={path}
            files={shown}
            selected={selected}
            selecting={selecting}
            columns={wide}
            refreshing={loading && !!files.length}
            onRefresh={onRefreshList}
            onPress={onPressRow}
            onMenu={onMenuRow}
            empty={
              loading ? (
                <LoadingState className="flex-1" />
              ) : (
                <EmptyState
                  icon={query ? SearchIcon : FileDirectoryIcon}
                  title={
                    query
                      ? tr("fileManager.nothingMatches")
                      : tr("fileManager.emptyFolder")
                  }
                  hint={
                    query ? undefined : tr("fileManager.uploadFilesOrMakeA")
                  }
                />
              )
            }
          />
        </View>
      </View>
      {sessionId ? (
        <TransferLine
          sessionId={sessionId}
          onPress={() => setTransfersOpen(true)}
        />
      ) : null}

      <ContextMenu
        at={menu?.at ?? null}
        items={menu ? itemMenu(menu.entry) : []}
        onClose={() => setMenu(null)}
      />

      <Sheet
        visible={placesOpen}
        onClose={() => setPlacesOpen(false)}
        title={tr("fileManager.places.places")}
        scroll
      >
        {places(() => setPlacesOpen(false))}
      </Sheet>

      <PromptSheet
        visible={!!dialog}
        title={
          dialog?.kind === "newFolder"
            ? tr("fileManager.newFolder")
            : dialog?.kind === "newFile"
              ? tr("fileManager.newFile")
              : dialog?.kind === "rename"
                ? tr("fileManager.rename2", { name: dialog.entry.name })
                : tr("fileManager.newLink")
        }
        description={
          dialog?.kind === "link"
            ? tr("fileManager.aLinkInThatPoints", {
                path,
                path2: dialog.entry.path,
              })
            : undefined
        }
        placeholder={tr("fileManager.name")}
        defaultValue={
          dialog?.kind === "rename"
            ? dialog.entry.name
            : dialog?.kind === "link"
              ? `${dialog.entry.name}-link`
              : ""
        }
        confirmLabel={
          dialog?.kind === "rename"
            ? tr("fileManager.rename")
            : tr("fileManager.create")
        }
        validate={validName}
        onSubmit={(v) => void submitDialog(v)}
        onCancel={() => setDialog(null)}
      />

      <PermissionsDialog
        visible={!!perms}
        fileName={perms?.name ?? ""}
        permissions={perms ? modeText(perms.mode).octal : undefined}
        onClose={() => setPerms(null)}
        onApply={(octal) => {
          const entry = perms;
          setPerms(null);
          if (!entry) return;
          void run(tr("fileManager.permissions"), () =>
            b.chmod(entry.path, parseInt(octal, 8)),
          ).then(refresh);
        }}
      />

      <PropertiesView
        open={!!props}
        entry={props}
        backend={b}
        onClose={() => setProps(null)}
        onPermissions={(e) => setPerms(e)}
      />

      {b.trash ? (
        <TrashView
          visible={trashOpen}
          trash={b.trash}
          onClose={() => setTrashOpen(false)}
          onRestored={refresh}
        />
      ) : null}

      {manager ? (
        <TransfersPanel
          open={transfersOpen}
          manager={manager}
          onClose={() => setTransfersOpen(false)}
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
        backend={b}
        startPath={path || "/"}
        onClose={() => setPick(null)}
        onPick={(dir) => {
          const p = pick;
          setPick(null);
          endSelect();
          if (p) void relocate(p.mode, p.entries, dir);
        }}
      />

      {editor ? (
        <FileViewer
          open
          name={editor.entry.name}
          path={editor.entry.path}
          text={editor.text}
          onClose={() => setEditor(null)}
          onSave={(text) => b.writeText(editor.entry.path, text)}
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
    </Surface>
  );
});
