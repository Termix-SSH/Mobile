import { useState, useEffect, useCallback } from "react";
import { View, ScrollView, Pressable, RefreshControl } from "react-native";
import * as Clipboard from "expo-clipboard";
import {
  ChevronRightIcon,
  CopyIcon,
  FileDirectoryOpenFillIcon,
  CodeSquareIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  PencilIcon,
  TrashIcon,
  CheckIcon,
  PlayIcon,
  ArrowSwitchIcon,
} from "@/ui/icons";
import { useRouter } from "expo-router";
import { Snippet, SnippetFolder } from "@/types";
import { publishSnippetSnapshot } from "@/widgets";
import { useThemeColor } from "@/contexts/ThemeContext";
import { Screen } from "@/components/Screen";
import {
  Text,
  Button,
  Input,
  Label,
  Sheet,
  SheetBody,
  EmptyState,
  FakeSwitch,
  SettingRow,
  ContextMenu,
  isSecondaryClick,
} from "@/ui";
import { useTerminalCustomization } from "@/contexts/TerminalCustomizationContext";
import { toast } from "@/utils/toast";
import { useRepositories } from "@/core/data/hooks";
import { useActiveAccount } from "@/core/accounts";
import { HostPicker } from "@/features/snippets/HostPicker";
import { RunOnHostsSheet } from "@/features/snippets/RunOnHostsSheet";
import { SnippetTransferSheet } from "@/features/snippets/SnippetTransferSheet";
import {
  filterIdOf,
  parseHostFilter,
  serializeHostFilter,
} from "@/features/snippets/targets";
import { isSshActive } from "@/utils/hosts";
import { groupSnippets } from "@/features/snippets/group";
import type { SSHHost } from "@/types";
import { t } from "@/i18n";

type SnippetFormData = {
  name: string;
  content: string;
  description: string;
  folder: string;
  isNote: boolean;
};

export default function Snippets() {
  const color = useThemeColor();
  const repos = useRepositories();
  const router = useRouter();
  const { config, updateConfig } = useTerminalCustomization();
  const account = useActiveAccount();
  const [hostList, setHostList] = useState<SSHHost[]>([]);
  const [targetIds, setTargetIds] = useState<Set<number>>(new Set());
  const [unknownTargets, setUnknownTargets] = useState<number[]>([]);
  const [targetsOpen, setTargetsOpen] = useState(false);
  const [runTarget, setRunTarget] = useState<Snippet | null>(null);
  const [menu, setMenu] = useState<{
    snippet: Snippet;
    at: { x: number; y: number };
  } | null>(null);
  const [transferOpen, setTransferOpen] = useState(false);

  const [snippets, setSnippets] = useState<Snippet[]>([]);
  const [folders, setFolders] = useState<SnippetFolder[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [collapsedFolders, setCollapsedFolders] = useState<Set<string | null>>(
    new Set(),
  );

  // Create/edit dialog
  const [editDialog, setEditDialog] = useState(false);
  const [editingSnippet, setEditingSnippet] = useState<Snippet | null>(null);
  const [form, setForm] = useState<SnippetFormData>({
    name: "",
    content: "",
    description: "",
    folder: "",
    isNote: false,
  });
  const [saving, setSaving] = useState(false);

  // Folder picker (inside edit dialog)
  const [folderPickerOpen, setFolderPickerOpen] = useState(false);

  // Delete snippet confirm
  const [deleteTarget, setDeleteTarget] = useState<Snippet | null>(null);
  const [deleting, setDeleting] = useState(false);

  // New folder dialog
  const [folderDialog, setFolderDialog] = useState(false);
  const [folderName, setFolderName] = useState("");
  const [creatingFolder, setCreatingFolder] = useState(false);

  // Delete folder confirm
  const [deleteFolderTarget, setDeleteFolderTarget] =
    useState<SnippetFolder | null>(null);
  const [deletingFolder, setDeletingFolder] = useState(false);
  const [renameFolderTarget, setRenameFolderTarget] = useState<string | null>(
    null,
  );
  const [renameFolderName, setRenameFolderName] = useState("");
  const [renamingFolder, setRenamingFolder] = useState(false);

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

  const openCreate = () => {
    setEditingSnippet(null);
    setFolderPickerOpen(false);
    setForm({
      name: "",
      content: "",
      description: "",
      folder: "",
      isNote: false,
    });
    setTargetIds(new Set());
    setUnknownTargets([]);
    setEditDialog(true);
  };

  const openEdit = (snippet: Snippet) => {
    setEditingSnippet(snippet);
    setFolderPickerOpen(false);
    setForm({
      name: snippet.name,
      content: snippet.content,
      description: snippet.description ?? "",
      folder: snippet.folder ?? "",
      isNote: !!snippet.isNote,
    });
    const saved = parseHostFilter(snippet.hostFilter);
    const known = new Map(
      hostList.map((h) => [filterIdOf(h, account.kind), h.id]),
    );
    setTargetIds(
      new Set(saved.flatMap((id) => (known.has(id) ? [known.get(id)!] : []))),
    );
    setUnknownTargets(saved.filter((id) => !known.has(id)));
    setEditDialog(true);
  };

  const handleSave = async () => {
    if (!form.name.trim()) {
      toast.error(t("settings.snippets.nameIsRequired"));
      return;
    }
    if (!form.content.trim()) {
      toast.error(t("settings.snippets.contentIsRequired"));
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        content: form.content.trim(),
        description: form.description.trim() || undefined,
        folder: form.folder.trim(),
        isNote: form.isNote,
        hostFilter: serializeHostFilter([
          ...unknownTargets,
          ...hostList
            .filter((h) => targetIds.has(h.id))
            .map((h) => filterIdOf(h, account.kind)),
        ]),
      };
      if (editingSnippet) {
        await repos.snippets.update(editingSnippet.id, payload);
        toast.success(t("settings.snippets.snippetUpdated"));
      } else {
        await repos.snippets.create(payload);
        toast.success(t("settings.snippets.snippetCreated"));
      }
      await load();
      setEditDialog(false);
    } catch {
      toast.error(t("settings.snippets.failedToSaveSnippet"));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await repos.snippets.remove(deleteTarget.id);
      toast.success(t("settings.snippets.snippetDeleted"));
      setDeleteTarget(null);
      await load();
    } catch {
      toast.error(t("settings.snippets.failedToDeleteSnippet"));
    } finally {
      setDeleting(false);
    }
  };

  const handleCreateFolder = async () => {
    if (!folderName.trim()) {
      toast.error(t("settings.snippets.folderNameIsRequired"));
      return;
    }
    setCreatingFolder(true);
    try {
      await repos.snippetFolders.create({ name: folderName.trim() });
      toast.success(t("settings.snippets.folderCreated"));
      setFolderDialog(false);
      setFolderName("");
      await load();
    } catch {
      toast.error(t("settings.snippets.failedToCreateFolder"));
    } finally {
      setCreatingFolder(false);
    }
  };

  const handleDeleteFolder = async () => {
    if (!deleteFolderTarget) return;
    setDeletingFolder(true);
    try {
      await repos.snippetFolders.remove(deleteFolderTarget.name);
      toast.success(t("settings.snippets.folderDeleted"));
      setDeleteFolderTarget(null);
      await load();
    } catch {
      toast.error(t("settings.snippets.failedToDeleteFolder"));
    } finally {
      setDeletingFolder(false);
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

  const submitFolderRename = async () => {
    const oldName = renameFolderTarget;
    const newName = renameFolderName.trim();
    if (!oldName || !newName || newName === oldName) {
      setRenameFolderTarget(null);
      return;
    }
    setRenamingFolder(true);
    try {
      await repos.snippetFolders.rename(oldName, newName);
      setRenameFolderTarget(null);
      setRenameFolderName("");
      await load();
      toast.success(t("settings.snippets.folderRenamed"));
    } catch (e: any) {
      toast.error(e?.message || t("settings.snippets.failedToRenameFolder"));
    } finally {
      setRenamingFolder(false);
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

  const renderSnippet = (snippet: Snippet, index: number, list: Snippet[]) => (
    <View
      key={snippet.id}
      className="flex-row items-center gap-2 border-b border-border px-3 py-3 hover:bg-muted/20"
      onPointerDown={(e) => {
        const n = e.nativeEvent;
        if (isSecondaryClick(n)) {
          setMenu({ snippet, at: { x: n.pageX ?? 0, y: n.pageY ?? 0 } });
        }
      }}
    >
      <CodeSquareIcon size={14} color={color("muted-foreground")} />
      <Pressable
        onPress={() => handleCopy(snippet)}
        onLongPress={snippet.isShared ? undefined : () => openEdit(snippet)}
        className="flex-1 active:opacity-60"
      >
        <Text
          weight="medium"
          className="text-sm text-foreground"
          numberOfLines={1}
        >
          {snippet.name}
        </Text>
        <Text
          className="mt-0.5 text-xs text-muted-foreground"
          numberOfLines={1}
        >
          {snippet.description || snippet.content}
        </Text>
      </Pressable>
      {snippet.isShared ? null : (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("settings.snippets.moveUp")}
            onPress={() => moveSnippet(list, index, -1)}
            disabled={index === 0}
            hitSlop={8}
            className="p-1 active:opacity-60"
            style={{ opacity: index === 0 ? 0.3 : 1 }}
          >
            <ChevronUpIcon size={14} color={color("muted-foreground")} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("settings.snippets.moveDown")}
            onPress={() => moveSnippet(list, index, 1)}
            disabled={index === list.length - 1}
            hitSlop={8}
            className="p-1 active:opacity-60"
            style={{ opacity: index === list.length - 1 ? 0.3 : 1 }}
          >
            <ChevronDownIcon size={14} color={color("muted-foreground")} />
          </Pressable>
        </>
      )}
      {!snippet.isNote && hostList.length > 0 ? (
        <Pressable
          onPress={() => setRunTarget(snippet)}
          accessibilityRole="button"
          accessibilityLabel={t("settings.snippets.runOnHosts", {
            name: snippet.name,
          })}
          hitSlop={8}
          className="p-1 active:opacity-60"
        >
          <PlayIcon size={14} color={color("muted-foreground")} />
        </Pressable>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("settings.snippets.copy", { name: snippet.name })}
        onPress={() => handleCopy(snippet)}
        hitSlop={8}
        className="p-1 active:opacity-60"
      >
        <CopyIcon size={14} color={color("muted-foreground")} />
      </Pressable>
      {snippet.isShared ? null : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("settings.snippets.delete", {
            name: snippet.name,
          })}
          onPress={() => setDeleteTarget(snippet)}
          hitSlop={8}
          className="p-1 active:opacity-60"
        >
          <TrashIcon size={14} color={color("destructive")} />
        </Pressable>
      )}
    </View>
  );

  const renderFolderSection = (
    label: string,
    folderKey: string | null,
    items: Snippet[],
    accentColor?: string,
  ) => {
    const collapsed = isFolderCollapsed(folderKey);
    return (
      <View key={folderKey ?? "__unfoldered__"}>
        <Pressable
          onPress={() => toggleFolder(folderKey)}
          className="flex-row items-center gap-2 border-b border-border bg-muted/20 px-3 py-2.5 active:bg-muted/40"
        >
          <FileDirectoryOpenFillIcon
            size={13}
            color={accentColor ?? color("muted-foreground")}
          />
          <Text
            weight="medium"
            className="flex-1 text-xs text-foreground"
            style={accentColor ? { color: accentColor } : undefined}
          >
            {label}
          </Text>
          <Text className="text-xs text-muted-foreground">{items.length}</Text>
          {folderKey !== null && (
            <>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("settings.snippets.renameFolder")}
                onPress={() => {
                  setRenameFolderTarget(folderKey);
                  setRenameFolderName(folderKey);
                }}
                hitSlop={8}
                className="p-1"
              >
                <PencilIcon size={12} color={color("muted-foreground")} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("settings.snippets.deleteFolder")}
                onPress={() => {
                  const f = folders.find((x) => x.name === folderKey);
                  if (f) setDeleteFolderTarget(f);
                }}
                hitSlop={8}
                className="p-1"
              >
                <TrashIcon size={12} color={color("muted-foreground")} />
              </Pressable>
            </>
          )}
          <ChevronDownIcon
            size={13}
            color={color("muted-foreground")}
            style={{ transform: [{ rotate: collapsed ? "-90deg" : "0deg" }] }}
          />
        </Pressable>
        {!collapsed &&
          (items.length === 0 ? (
            <View className="border-b border-border px-3 py-3">
              <Text className="text-xs italic text-muted-foreground">
                {t("settings.snippets.noSnippetsInThisFolder")}
              </Text>
            </View>
          ) : (
            items.map((sn, i) => renderSnippet(sn, i, items))
          ))}
      </View>
    );
  };

  return (
    <Screen
      title={t("settings.snippets.snippets")}
      onBack={() => router.back()}
      headerRight={
        <View className="flex-row gap-2">
          <Button
            variant="ghost"
            size="icon"
            accessibilityLabel={t("settings.snippets.importAndExport")}
            onPress={() => setTransferOpen(true)}
            icon={
              <ArrowSwitchIcon size={18} color={color("muted-foreground")} />
            }
          />
          <Button
            variant="ghost"
            size="sm"
            onPress={() => setFolderDialog(true)}
          >
            {t("settings.snippets.folder")}
          </Button>
          <Button variant="default" size="sm" onPress={openCreate}>
            {t("settings.snippets.new")}
          </Button>
        </View>
      }
    >
      {loading ? (
        <View className="flex-1 items-center justify-center">
          <Text className="text-sm text-muted-foreground">
            {t("settings.snippets.loading")}
          </Text>
        </View>
      ) : loadFailed && snippets.length === 0 ? (
        <View className="flex-1 justify-center">
          <EmptyState
            icon={CodeSquareIcon}
            title={t("settings.snippets.couldNotLoadSnippets")}
            hint={t("settings.snippets.checkTheConnectionToYour")}
            action={
              <Button variant="default" size="lg" onPress={onRefresh}>
                {t("settings.snippets.tryAgain")}
              </Button>
            }
          />
        </View>
      ) : snippets.length === 0 && folders.length === 0 ? (
        <View className="flex-1 justify-center">
          <EmptyState
            icon={CodeSquareIcon}
            title={t("settings.snippets.noSnippetsYet")}
            hint={t("settings.snippets.createYourFirstSnippetOr")}
            action={
              <Button variant="default" size="lg" onPress={openCreate}>
                {t("settings.snippets.createSnippet")}
              </Button>
            }
          />
        </View>
      ) : (
        <ScrollView
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={color("muted-foreground")}
              colors={[color("muted-foreground")]}
            />
          }
        >
          <View className="border-b border-border px-3">
            <SettingRow
              label={t("settings.snippets.askBeforeRunning")}
              description={t("settings.snippets.confirmBeforeASnippetRuns")}
              last
            >
              <FakeSwitch
                checked={!!config.confirmSnippetRun}
                onChange={(v) =>
                  void updateConfig({ confirmSnippetRun: v }).catch(() => {})
                }
              />
            </SettingRow>
          </View>
          {unfoldered.length > 0 &&
            renderFolderSection("Uncategorized", null, unfoldered)}
          {groups.map((group) =>
            renderFolderSection(
              group.label,
              group.key,
              group.items,
              group.color,
            ),
          )}
        </ScrollView>
      )}

      {/* Create / Edit dialog */}
      <Sheet
        scroll
        visible={editDialog}
        onClose={() => setEditDialog(false)}
        title={
          editingSnippet
            ? t("settings.snippets.editSnippet")
            : t("settings.snippets.newSnippet")
        }
        footer={
          <View className="flex-row gap-2">
            <Button
              variant="muted"
              className="flex-1"
              onPress={() => setEditDialog(false)}
            >
              {t("settings.snippets.cancel")}
            </Button>
            <Button
              variant="default"
              className="flex-1"
              loading={saving}
              onPress={handleSave}
            >
              {editingSnippet
                ? t("settings.snippets.save")
                : t("settings.snippets.create")}
            </Button>
          </View>
        }
      >
        <SheetBody>
          <View className="gap-3">
            <View className="gap-1">
              <Label>{t("settings.snippets.name")}</Label>
              <Input
                value={form.name}
                onChangeText={(v) => setForm((f) => ({ ...f, name: v }))}
                placeholder={t("settings.snippets.eGUpdatePackages")}
                autoCapitalize="none"
              />
            </View>
            <View className="gap-1">
              <Label>{t("settings.snippets.content")}</Label>
              <Input
                value={form.content}
                onChangeText={(v) => setForm((f) => ({ ...f, content: v }))}
                placeholder="e.g. sudo apt update && sudo apt upgrade -y"
                autoCapitalize="none"
                autoCorrect={false}
                multiline
                numberOfLines={3}
                className="min-h-[72px]"
              />
            </View>
            <View className="gap-1">
              <Label>{t("settings.snippets.descriptionOptional")}</Label>
              <Input
                value={form.description}
                onChangeText={(v) => setForm((f) => ({ ...f, description: v }))}
                placeholder={t("settings.snippets.shortDescription")}
                autoCapitalize="sentences"
              />
            </View>
            <View className="gap-1">
              <Label>{t("settings.snippets.folderOptional")}</Label>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("settings.snippets.selectFolder")}
                accessibilityState={{ expanded: folderPickerOpen }}
                onPress={() => setFolderPickerOpen((open) => !open)}
                className="h-10 flex-row items-center gap-2 border border-input bg-card px-2.5 active:opacity-70"
              >
                <FileDirectoryOpenFillIcon
                  size={14}
                  color={color("muted-foreground")}
                />
                <Text
                  className={`flex-1 text-sm ${form.folder ? "text-foreground" : "text-muted-foreground"}`}
                >
                  {form.folder || t("settings.snippets.noFolder")}
                </Text>
                <ChevronRightIcon size={14} color={color("muted-foreground")} />
              </Pressable>
              {folderPickerOpen ? (
                <View className="border border-border">
                  <Pressable
                    onPress={() => {
                      setForm((f) => ({ ...f, folder: "" }));
                      setFolderPickerOpen(false);
                    }}
                    className="flex-row items-center gap-3 border-b border-border px-4 py-3 active:bg-muted/30"
                  >
                    <FileDirectoryOpenFillIcon
                      size={14}
                      color={color("muted-foreground")}
                    />
                    <Text className="flex-1 text-sm text-foreground">
                      {t("settings.snippets.noFolder")}
                    </Text>
                    {!form.folder && (
                      <CheckIcon size={14} color={color("fg")} />
                    )}
                  </Pressable>
                  {folders.map((folder) => (
                    <Pressable
                      key={folder.id}
                      onPress={() => {
                        setForm((f) => ({ ...f, folder: folder.name }));
                        setFolderPickerOpen(false);
                      }}
                      className="flex-row items-center gap-3 border-b border-border px-4 py-3 active:bg-muted/30"
                    >
                      <FileDirectoryOpenFillIcon
                        size={14}
                        color={folder.color ?? color("muted-foreground")}
                      />
                      <Text className="flex-1 text-sm text-foreground">
                        {folder.name}
                      </Text>
                      {form.folder === folder.name && (
                        <CheckIcon size={14} color={color("fg")} />
                      )}
                    </Pressable>
                  ))}
                </View>
              ) : null}
            </View>
            {!form.isNote ? (
              <View className="gap-1">
                <Label>{t("settings.snippets.targetHostsOptional")}</Label>
                <Pressable
                  onPress={() => setTargetsOpen(true)}
                  className="h-10 flex-row items-center gap-2 border border-input bg-card px-2.5 active:opacity-70"
                >
                  <Text
                    className={`flex-1 text-sm ${targetIds.size ? "text-foreground" : "text-muted-foreground"}`}
                  >
                    {targetIds.size
                      ? t("common.hostCount", { count: targetIds.size })
                      : t("settings.snippets.none")}
                  </Text>
                  <ChevronRightIcon
                    size={14}
                    color={color("muted-foreground")}
                  />
                </Pressable>
              </View>
            ) : null}
            <SettingRow
              label={t("settings.snippets.note")}
              description={t("settings.snippets.pastedIntoTheTerminalWithout")}
              last
            >
              <FakeSwitch
                checked={form.isNote}
                onChange={(v) => setForm((f) => ({ ...f, isNote: v }))}
              />
            </SettingRow>
          </View>
        </SheetBody>
      </Sheet>

      <HostPicker
        visible={targetsOpen}
        title={t("settings.snippets.targetHosts")}
        hosts={hostList}
        selected={targetIds}
        onChange={setTargetIds}
        onClose={() => setTargetsOpen(false)}
      />
      <RunOnHostsSheet snippet={runTarget} onClose={() => setRunTarget(null)} />
      <ContextMenu
        at={menu?.at ?? null}
        onClose={() => setMenu(null)}
        items={
          menu
            ? [
                {
                  id: "copy",
                  label: t("settings.snippets.copy2"),
                  onPress: () => handleCopy(menu.snippet),
                },
                ...(menu.snippet.isShared
                  ? []
                  : [
                      {
                        id: "edit",
                        label: t("settings.snippets.edit"),
                        onPress: () => openEdit(menu.snippet),
                      },
                    ]),
                ...(!menu.snippet.isNote && hostList.length > 0
                  ? [
                      {
                        id: "run",
                        label: t("settings.snippets.runOnHosts2"),
                        onPress: () => setRunTarget(menu.snippet),
                      },
                    ]
                  : []),
                ...(menu.snippet.isShared
                  ? []
                  : [
                      {
                        id: "delete",
                        label: t("settings.snippets.delete2"),
                        destructive: true,
                        onPress: () => setDeleteTarget(menu.snippet),
                      },
                    ]),
              ]
            : []
        }
      />
      <SnippetTransferSheet
        visible={transferOpen}
        onClose={() => setTransferOpen(false)}
      />

      {/* Delete snippet confirm */}
      <Sheet
        scroll
        visible={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title={t("settings.snippets.deleteSnippet")}
        description={t("settings.snippets.deleteThisCannotBeUndone", {
          name: deleteTarget?.name,
        })}
        footer={
          <View className="flex-row gap-2">
            <Button
              variant="muted"
              className="flex-1"
              onPress={() => setDeleteTarget(null)}
            >
              {t("settings.snippets.cancel")}
            </Button>
            <Button
              variant="destructive"
              className="flex-1"
              loading={deleting}
              onPress={handleDelete}
            >
              {t("settings.snippets.delete2")}
            </Button>
          </View>
        }
      />

      {/* Rename folder dialog */}
      <Sheet
        scroll
        visible={renameFolderTarget !== null}
        onClose={() => setRenameFolderTarget(null)}
        title={t("settings.snippets.renameFolder2")}
        footer={
          <View className="flex-row gap-2">
            <Button
              variant="muted"
              className="flex-1"
              onPress={() => setRenameFolderTarget(null)}
            >
              {t("settings.snippets.cancel")}
            </Button>
            <Button
              variant="default"
              className="flex-1"
              loading={renamingFolder}
              onPress={submitFolderRename}
            >
              {t("settings.snippets.rename")}
            </Button>
          </View>
        }
      >
        <SheetBody>
          <View className="gap-1">
            <Label>{t("settings.snippets.folderName")}</Label>
            <Input
              value={renameFolderName}
              onChangeText={setRenameFolderName}
              placeholder={t("settings.snippets.eGSystem")}
              autoCapitalize="words"
            />
          </View>
        </SheetBody>
      </Sheet>

      {/* New folder dialog */}
      <Sheet
        scroll
        visible={folderDialog}
        onClose={() => setFolderDialog(false)}
        title={t("settings.snippets.newFolder")}
        footer={
          <View className="flex-row gap-2">
            <Button
              variant="muted"
              className="flex-1"
              onPress={() => setFolderDialog(false)}
            >
              {t("settings.snippets.cancel")}
            </Button>
            <Button
              variant="default"
              className="flex-1"
              loading={creatingFolder}
              onPress={handleCreateFolder}
            >
              {t("settings.snippets.create")}
            </Button>
          </View>
        }
      >
        <SheetBody>
          <View className="gap-1">
            <Label>{t("settings.snippets.folderName")}</Label>
            <Input
              value={folderName}
              onChangeText={setFolderName}
              placeholder={t("settings.snippets.eGSystem")}
              autoCapitalize="words"
            />
          </View>
        </SheetBody>
      </Sheet>

      {/* Delete folder confirm */}
      <Sheet
        scroll
        visible={!!deleteFolderTarget}
        onClose={() => setDeleteFolderTarget(null)}
        title={t("settings.snippets.deleteFolder2")}
        description={t("settings.snippets.deleteSnippetsInThisFolder", {
          name: deleteFolderTarget?.name,
        })}
        footer={
          <View className="flex-row gap-2">
            <Button
              variant="muted"
              className="flex-1"
              onPress={() => setDeleteFolderTarget(null)}
            >
              {t("settings.snippets.cancel")}
            </Button>
            <Button
              variant="destructive"
              className="flex-1"
              loading={deletingFolder}
              onPress={handleDeleteFolder}
            >
              {t("settings.snippets.delete2")}
            </Button>
          </View>
        }
      />
    </Screen>
  );
}
