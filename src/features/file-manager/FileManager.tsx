import { forwardRef, useImperativeHandle, useMemo, useState } from "react";
import { ScrollView, View, type LayoutChangeEvent } from "react-native";
import * as Clipboard from "expo-clipboard";
import { FileDirectoryIcon, SearchIcon } from "@/ui/icons";
import {
  EmptyState,
  LoadingState,
  Notice,
  Pane,
  Surface,
  ToolRow,
  useConfirm,
} from "@/ui";
import { SIZES } from "@/constants/tokens";
import type { ConnectionOrigin } from "@/core/transport";
import { TransferLine } from "@/screens/shell/TransferLine";
import type { RemoteFilesProtocol } from "@/core/api/modules/files";
import type { SSHHost } from "@/types";
import { toast } from "@/utils/toast";
import { visibleFiles } from "./actions";
import { remoteName } from "./backend/paths";
import type { FileEntry } from "./backend/types";
import { ConnectingView } from "./connection/ConnectingView";
import { RelayConnector } from "./connection/RelayConnector";
import { useFileBackend } from "./connection/useFileBackend";
import { addMenu, itemMenu, moreMenu } from "./file-menus";
import { FileSheets, type Pick } from "./FileSheets";
import { PathToolbar, SelectionToolbar } from "./FileToolbar";
import { FileList } from "./list/FileList";
import { FileTableHead } from "./list/FileTableHead";
import type { NameDialog } from "./name-dialog";
import { clearPaths } from "./path-history";
import { PlacesList } from "./PlacesList";
import { updateFileSettings, useFileSettings } from "./settings";
import { useBusy } from "./useBusy";
import { NO_HISTORY, useDirectory } from "./useDirectory";
import { useFileChanges } from "./useFileChanges";
import { useFileOpen } from "./useFileOpen";
import { useFileTransfers } from "./useFileTransfers";
import { useSelection } from "./useSelection";
import { sortEntries, type SortBy } from "./utils/fileUtils";
import { useDebouncedValue, useStableCallback } from "@/utils/hooks";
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

/** Wide enough for the places at the left and the columns. */
const WIDE = 700;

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
    /** Files over FTP, WebDAV or SMB, through the server. */
    protocol?: RemoteFilesProtocol;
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
    protocol,
  },
  ref,
) {
  const confirm = useConfirm();
  const settings = useFileSettings();
  const conn = useFileBackend(host, type, isVisible, origin, protocol);
  const backend = conn.state.phase === "ready" ? conn.state.backend : null;

  const [query, setQuery] = useState("");
  // Each keystroke would sort a big folder again.
  const searchText = useDebouncedValue(query, 150);
  const [searching, setSearching] = useState(false);
  const [clipboard, setClipboard] = useState<{
    mode: "copy" | "move";
    entries: FileEntry[];
  } | null>(null);
  const [menu, setMenu] = useState<{
    entry: FileEntry;
    at: { x: number; y: number };
  } | null>(null);
  const [wide, setWide] = useState(false);
  const [placesOpen, setPlacesOpen] = useState(false);
  const [dialog, setDialog] = useState<NameDialog>(null);
  const [perms, setPerms] = useState<FileEntry | null>(null);
  const [props, setProps] = useState<FileEntry | null>(null);
  const [trashOpen, setTrashOpen] = useState(false);
  const [transfersOpen, setTransfersOpen] = useState(false);
  const [pick, setPick] = useState<Pick>(null);

  const { selecting, setSelecting, selected, setSelected, toggle, endSelect } =
    useSelection();
  const {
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
  } = useDirectory({
    backend,
    // The start folder is an SFTP setting, other protocols have their own root.
    defaultPath: protocol ? undefined : host.defaultPath,
    followPath,
    historyKey,
    onListed: endSelect,
  });
  const { busy, setBusy, run } = useBusy();
  const { manager, transferSum, queueUploads, pickUploads, download } =
    useFileTransfers({
      backend,
      host,
      sessionId,
      pathRef,
      refresh,
      run,
    });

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

  const opened = useFileOpen({
    backend,
    files,
    selecting,
    toggle,
    load,
    download,
    confirm,
    run,
    setBusy,
  });
  const { open, shareEntry, openWithEntry } = opened;
  const { removeEntries, relocate, submitName } = useFileChanges({
    backend,
    path,
    confirm,
    confirmBeforeTrash: settings.confirmBeforeTrash,
    run,
    setBusy,
    refresh,
  });

  const selectedEntries = () => files.filter((f) => selected.has(f.path));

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

  // Stays mounted in the same place once connected: it keeps the server's
  // session alive and ends it when the tab closes.
  const relayHost =
    conn.state.phase === "relay"
      ? conn.state.host
      : conn.state.phase === "ready"
        ? conn.state.relay
        : undefined;
  const connector = relayHost ? (
    <RelayConnector
      host={relayHost}
      onReady={conn.relayReady}
      onStatus={(s) => s.failure && conn.relayFailed(s.failure)}
    />
  ) : null;

  if (conn.state.phase !== "ready") {
    return (
      <>
        <ConnectingView conn={conn} onClose={onClose} />
        {connector}
      </>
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

  const rowMenu = (entry: FileEntry) =>
    itemMenu(entry, !!b.trash, {
      open: (e) => void open(e),
      openWith: (e) => void openWithEntry(e),
      download: (e) => void download([e]),
      share: (e) => void shareEntry(e),
      select: (e) => {
        setSelecting(true);
        setSelected(new Set([e.path]));
      },
      rename: (e) => setDialog({ kind: "rename", entry: e }),
      copyTo: b.copy
        ? (e) => setPick({ mode: "copy", entries: [e] })
        : undefined,
      moveTo: (e) => setPick({ mode: "move", entries: [e] }),
      cut: (e) => setClipboard({ mode: "move", entries: [e] }),
      copy: b.copy
        ? (e) => setClipboard({ mode: "copy", entries: [e] })
        : undefined,
      copyPath: (e) => {
        void Clipboard.setStringAsync(e.path);
        toast.success(tr("fileManager.pathCopied"));
      },
      makeLink: b.symlink
        ? (e) => setDialog({ kind: "link", entry: e })
        : undefined,
      permissions: b.chmod ? setPerms : undefined,
      properties: setProps,
      remove: (e) => void removeEntries([e]),
    });

  const actionRow = selecting ? (
    <SelectionToolbar
      count={selected.size}
      onDone={endSelect}
      onSelectAll={() => setSelected(new Set(shown.map((f) => f.path)))}
      onDownload={() => {
        void download(selectedEntries());
        endSelect();
      }}
      onCopyTo={
        b.copy
          ? () => setPick({ mode: "copy", entries: selectedEntries() })
          : undefined
      }
      onMoveTo={() => setPick({ mode: "move", entries: selectedEntries() })}
      onDelete={() => {
        const entries = selectedEntries();
        endSelect();
        void removeEntries(entries);
      }}
    />
  ) : (
    <PathToolbar
      path={path}
      onNavigate={(p) => void load(p)}
      searching={searching}
      query={query}
      onQuery={setQuery}
      onSearch={() => setSearching(true)}
      onCloseSearch={() => {
        setQuery("");
        setSearching(false);
      }}
      pasteCount={clipboard?.entries.length ?? 0}
      onPaste={() => {
        const c = clipboard;
        setClipboard(null);
        if (c) void relocate(c.mode, c.entries, path);
      }}
      addItems={addMenu({
        newFile: () => setDialog({ kind: "newFile" }),
        newFolder: () => setDialog({ kind: "newFolder" }),
        upload: () => void pickUploads(),
      })}
      moreItems={moreMenu({
        wide,
        sortBy: settings.sortBy,
        sortOrder: settings.sortOrder,
        showHidden: settings.showHidden,
        onPlaces: () => setPlacesOpen(true),
        onRefresh: () => void load(path),
        onSelect: () => setSelecting(true),
        onTransfers: () => setTransfersOpen(true),
        onTrash: b.trash ? () => setTrashOpen(true) : undefined,
        onFolderProperties: () =>
          setProps({
            name: remoteName(path),
            path,
            type: "directory",
            size: 0,
            mtime: null,
            mode: null,
          }),
        onSort: sortBy,
        onToggleHidden: () =>
          void updateFileSettings({ showHidden: !settings.showHidden }),
      })}
    />
  );

  const places = (close?: () => void) => (
    <PlacesList
      path={path}
      home={home}
      start={protocol ? undefined : host.defaultPath}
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
    <>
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
              <FileTableHead
                selecting={selecting}
                sortBy={settings.sortBy}
                sortOrder={settings.sortOrder}
                onSort={sortBy}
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

        <FileSheets
          backend={b}
          path={path}
          menuAt={menu?.at ?? null}
          menuItems={menu ? rowMenu(menu.entry) : []}
          onCloseMenu={() => setMenu(null)}
          placesOpen={placesOpen}
          places={places(() => setPlacesOpen(false))}
          onClosePlaces={() => setPlacesOpen(false)}
          dialog={dialog}
          onSubmitName={(v) => {
            setDialog(null);
            void submitName(dialog, v);
          }}
          onCancelName={() => setDialog(null)}
          perms={perms}
          onClosePerms={() => setPerms(null)}
          onApplyPerms={(octal) => {
            const entry = perms;
            setPerms(null);
            const chmod = b.chmod;
            if (!entry || !chmod) return;
            void run(tr("fileManager.permissions"), () =>
              chmod(entry.path, parseInt(octal, 8)),
            ).then(refresh);
          }}
          props={props}
          onCloseProps={() => setProps(null)}
          onPermissions={setPerms}
          trashOpen={trashOpen}
          onCloseTrash={() => setTrashOpen(false)}
          onRestored={refresh}
          manager={manager}
          transfersOpen={transfersOpen}
          onCloseTransfers={() => setTransfersOpen(false)}
          pick={pick}
          onClosePick={() => setPick(null)}
          onPick={(dir) => {
            const p = pick;
            setPick(null);
            endSelect();
            if (p) void relocate(p.mode, p.entries, dir);
          }}
          files={opened}
        />
      </Surface>
      {connector}
    </>
  );
});
