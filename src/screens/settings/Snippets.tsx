import { useState, useEffect, useCallback } from "react";
import { View, ScrollView, RefreshControl } from "react-native";
import * as Clipboard from "expo-clipboard";
import {
  ArrowSwitchIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  CodeSquareIcon,
  CopyIcon,
  FileDirectoryIcon,
  PencilIcon,
  PlayIcon,
  PlusIcon,
  TrashIcon,
} from "@/ui/icons";
import { useRouter } from "expo-router";
import { Snippet, SnippetFolder } from "@/types";
import { publishSnippetSnapshot } from "@/widgets";
import { useThemeColor } from "@/contexts/ThemeContext";
import { Screen } from "@/components/Screen";
import {
  ActionRow,
  Badge,
  Button,
  EmptyState,
  IconButton,
  InlineView,
  List,
  ListGroup,
  ListRow,
  LoadingState,
  Pane,
  PromptSheet,
  SettingRow,
  Switch,
  useConfirm,
  type MenuItem,
} from "@/ui";
import { useBottomInset } from "@/ui/bottom-inset";
import { useTerminalCustomization } from "@/contexts/TerminalCustomizationContext";
import { toast } from "@/utils/toast";
import { useRepositories } from "@/core/data/hooks";
import { RunOnHostsSheet } from "@/features/snippets/RunOnHostsSheet";
import { SnippetTransferSheet } from "@/features/snippets/SnippetTransferSheet";
import { SnippetDetail } from "@/features/snippets/SnippetDetail";
import { SnippetEditor } from "@/features/snippets/SnippetEditor";
import { parseHostFilter } from "@/features/snippets/targets";
import { isSshActive } from "@/utils/hosts";
import { groupSnippets } from "@/features/snippets/group";
import { useWindowInfo } from "@/utils/window-class";
import { SPACE } from "@/constants/tokens";
import type { SSHHost } from "@/types";
import { t } from "@/i18n";

/** The list beside the open snippet on wide windows. */
const LIST_WIDTH = 320;

export default function Snippets() {
  const color = useThemeColor();
  const bottom = useBottomInset();
  const { isWide } = useWindowInfo();
  const confirm = useConfirm();
  const repos = useRepositories();
  const router = useRouter();
  const { config, updateConfig } = useTerminalCustomization();
  const [hostList, setHostList] = useState<SSHHost[]>([]);
  const [runTarget, setRunTarget] = useState<Snippet | null>(null);
  const [transferOpen, setTransferOpen] = useState(false);
  const [openId, setOpenId] = useState<number | null>(null);
  /** The snippet in the editor, null for a new one. */
  const [editing, setEditing] = useState<{ snippet: Snippet | null } | null>(
    null,
  );
  const [newFolder, setNewFolder] = useState(false);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [folderBusy, setFolderBusy] = useState(false);

  const [snippets, setSnippets] = useState<Snippet[]>([]);
  const [folders, setFolders] = useState<SnippetFolder[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [collapsedFolders, setCollapsedFolders] = useState<Set<string | null>>(
    new Set(),
  );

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

  const toggleFolder = (key: string | null) => {
    setCollapsedFolders((prev) => {
      const next = new Set(prev);
      const id = key ?? "__unfoldered__";
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const isFolderCollapsed = (key: string | null) =>
    collapsedFolders.has(key ?? "__unfoldered__");

  const handleCopy = async (snippet: Snippet) => {
    await Clipboard.setStringAsync(snippet.content);
    toast.success(t("settings.snippets.copied", { name: snippet.name }));
  };

  const handleDelete = async (snippet: Snippet) => {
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
      setOpenId((id) => (id === snippet.id ? null : id));
      await load();
    } catch {
      toast.error(t("settings.snippets.failedToDeleteSnippet"));
    }
  };

  const createFolder = async (value: string) => {
    setFolderBusy(true);
    try {
      await repos.snippetFolders.create({ name: value.trim() });
      toast.success(t("settings.snippets.folderCreated"));
      setNewFolder(false);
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

  const renameFolder = async (value: string) => {
    const oldName = renaming;
    const newName = value.trim();
    if (!oldName || !newName || newName === oldName) {
      setRenaming(null);
      return;
    }
    setFolderBusy(true);
    try {
      await repos.snippetFolders.rename(oldName, newName);
      setRenaming(null);
      await load();
      toast.success(t("settings.snippets.folderRenamed"));
    } catch (e: any) {
      toast.error(e?.message || t("settings.snippets.failedToRenameFolder"));
    } finally {
      setFolderBusy(false);
    }
  };

  // Saved folders show even when empty, so a new folder can be filled.
  const filled = groupSnippets(snippets, folders);
  const unfoldered = filled.find((g) => g.key === "")?.items ?? [];
  const groups = [
    ...filled.filter((g) => g.key !== ""),
    ...folders
      .filter((f) => !filled.some((g) => g.key === f.name))
      .map((f) => ({
        key: f.name,
        label: f.name,
        color: f.color ?? undefined,
        items: [] as Snippet[],
      })),
  ].sort((a, b) => a.key.localeCompare(b.key));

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

  const canRun = (snippet: Snippet) => !snippet.isNote && hostList.length > 0;

  const menuOf = (
    snippet: Snippet,
    index: number,
    list: Snippet[],
  ): MenuItem[] => {
    const own = !snippet.isShared;
    return [
      {
        id: "copy",
        icon: CopyIcon,
        label: t("settings.snippets.copy2"),
        onPress: () => void handleCopy(snippet),
      },
      ...(canRun(snippet)
        ? [
            {
              id: "run",
              icon: PlayIcon,
              label: t("settings.snippets.runOnHosts2"),
              onPress: () => setRunTarget(snippet),
            },
          ]
        : []),
      ...(own
        ? [
            {
              id: "edit",
              icon: PencilIcon,
              label: t("settings.snippets.edit"),
              onPress: () => setEditing({ snippet }),
            },
            {
              id: "up",
              icon: ChevronUpIcon,
              label: t("settings.snippets.moveUp"),
              disabled: index === 0,
              onPress: () => void moveSnippet(list, index, -1),
            },
            {
              id: "down",
              icon: ChevronDownIcon,
              label: t("settings.snippets.moveDown"),
              disabled: index === list.length - 1,
              onPress: () => void moveSnippet(list, index, 1),
            },
            {
              id: "delete",
              icon: TrashIcon,
              label: t("settings.snippets.delete2"),
              destructive: true,
              separated: true,
              onPress: () => void handleDelete(snippet),
            },
          ]
        : []),
    ];
  };

  const renderFolderSection = (
    label: string,
    folderKey: string | null,
    items: Snippet[],
    accentColor?: string,
  ) => {
    const collapsed = isFolderCollapsed(folderKey);
    return (
      <View key={folderKey ?? "__unfoldered__"}>
        <ListGroup
          count={items.length}
          color={accentColor}
          open={!collapsed}
          onToggle={() => toggleFolder(folderKey)}
          action={
            folderKey !== null && folders.some((f) => f.name === folderKey) ? (
              <View className="flex-row">
                <IconButton
                  small
                  icon={PencilIcon}
                  label={t("settings.snippets.renameFolder")}
                  onPress={() => setRenaming(folderKey)}
                />
                <IconButton
                  small
                  icon={TrashIcon}
                  label={t("settings.snippets.deleteFolder")}
                  onPress={() => void deleteFolder(folderKey)}
                />
              </View>
            ) : undefined
          }
        >
          {label}
        </ListGroup>
        {collapsed ? null : items.length === 0 ? (
          <ListRow
            title={t("settings.snippets.noSnippetsInThisFolder")}
            dimmed
          />
        ) : (
          items.map((snippet, index) => (
            <ListRow
              key={snippet.id}
              title={snippet.name}
              meta={snippet.description || snippet.content}
              badges={
                snippet.isNote ? (
                  <Badge variant="neutral">{t("settings.snippets.note")}</Badge>
                ) : null
              }
              selected={isWide && openId === snippet.id}
              onPress={() => setOpenId(snippet.id)}
              onLongPress={
                snippet.isShared ? undefined : () => setEditing({ snippet })
              }
              end={
                <IconButton
                  icon={CopyIcon}
                  label={t("settings.snippets.copy", { name: snippet.name })}
                  onPress={() => void handleCopy(snippet)}
                />
              }
              menu={menuOf(snippet, index, items)}
            />
          ))
        )}
      </View>
    );
  };

  const open = snippets.find((s) => s.id === openId) ?? null;
  const detail = open ? (
    <SnippetDetail
      snippet={open}
      targets={parseHostFilter(open.hostFilter).length}
      onCopy={() => void handleCopy(open)}
      onRun={canRun(open) ? () => setRunTarget(open) : undefined}
      onEdit={open.isShared ? undefined : () => setEditing({ snippet: open })}
      onDelete={open.isShared ? undefined : () => void handleDelete(open)}
    />
  ) : null;

  const list = (
    <ScrollView
      className="flex-1"
      contentContainerClassName="gap-3 p-3"
      contentContainerStyle={{ paddingBottom: bottom + SPACE[3] }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={color("fg-dim")}
          colors={[color("fg-dim")]}
        />
      }
    >
      <List>
        {unfoldered.length > 0 &&
          renderFolderSection(
            t("settings.snippets.noFolder"),
            null,
            unfoldered,
          )}
        {groups.map((group) =>
          renderFolderSection(group.label, group.key, group.items, group.color),
        )}
      </List>
      <View className="px-3">
        <SettingRow
          label={t("settings.snippets.askBeforeRunning")}
          description={t("settings.snippets.confirmBeforeASnippetRuns")}
          last
        >
          <Switch
            checked={!!config.confirmSnippetRun}
            onChange={(v) =>
              void updateConfig({ confirmSnippetRun: v }).catch(() => {})
            }
          />
        </SettingRow>
      </View>
    </ScrollView>
  );

  return (
    <Screen
      title={t("settings.snippets.snippets")}
      onBack={() => router.back()}
      overlay={
        isWide ? null : (
          <InlineView
            open={!!open}
            onClose={() => setOpenId(null)}
            title={open?.name}
            bare
            scroll={false}
          >
            {detail}
          </InlineView>
        )
      }
    >
      <ActionRow
        end={
          <IconButton
            icon={ArrowSwitchIcon}
            label={t("settings.snippets.importAndExport")}
            onPress={() => setTransferOpen(true)}
          />
        }
      >
        <Button
          icon={<PlusIcon />}
          onPress={() => setEditing({ snippet: null })}
        >
          {t("settings.snippets.new")}
        </Button>
        <Button
          variant="normal"
          icon={<FileDirectoryIcon />}
          onPress={() => setNewFolder(true)}
        >
          {t("settings.snippets.folder")}
        </Button>
      </ActionRow>

      {loading ? (
        <LoadingState className="flex-1" />
      ) : loadFailed && snippets.length === 0 ? (
        <EmptyState
          className="flex-1"
          icon={CodeSquareIcon}
          title={t("settings.snippets.couldNotLoadSnippets")}
          hint={t("settings.snippets.checkTheConnectionToYour")}
          action={
            <Button onPress={onRefresh}>
              {t("settings.snippets.tryAgain")}
            </Button>
          }
        />
      ) : snippets.length === 0 && folders.length === 0 ? (
        <EmptyState
          className="flex-1"
          icon={CodeSquareIcon}
          title={t("settings.snippets.noSnippetsYet")}
          hint={t("settings.snippets.createYourFirstSnippetOr")}
          action={
            <Button onPress={() => setEditing({ snippet: null })}>
              {t("settings.snippets.createSnippet")}
            </Button>
          }
        />
      ) : isWide ? (
        <View className="flex-1 flex-row">
          <Pane edge="right" style={{ width: LIST_WIDTH }}>
            {list}
          </Pane>
          <View className="flex-1">
            {detail ?? (
              <EmptyState
                className="flex-1"
                icon={CodeSquareIcon}
                title={t("settings.snippets.pickASnippet")}
              />
            )}
          </View>
        </View>
      ) : (
        list
      )}

      {editing ? (
        <SnippetEditor
          key={editing.snippet?.id ?? "new"}
          snippet={editing.snippet}
          folders={folders}
          hosts={hostList}
          onClose={() => setEditing(null)}
          onSaved={load}
        />
      ) : null}
      <RunOnHostsSheet snippet={runTarget} onClose={() => setRunTarget(null)} />
      <SnippetTransferSheet
        visible={transferOpen}
        onClose={() => setTransferOpen(false)}
      />
      <PromptSheet
        visible={newFolder || renaming !== null}
        title={
          renaming !== null
            ? t("settings.snippets.renameFolder2")
            : t("settings.snippets.newFolder")
        }
        placeholder={t("settings.snippets.eGSystem")}
        defaultValue={renaming ?? ""}
        confirmLabel={
          renaming !== null
            ? t("settings.snippets.rename")
            : t("settings.snippets.create")
        }
        loading={folderBusy}
        onSubmit={(value) =>
          void (renaming !== null ? renameFolder(value) : createFolder(value))
        }
        onCancel={() => {
          setNewFolder(false);
          setRenaming(null);
        }}
      />
    </Screen>
  );
}
