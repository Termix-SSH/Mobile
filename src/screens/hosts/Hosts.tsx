import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { RefreshControl, ScrollView, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  SortDescIcon,
  DownloadIcon,
  FilterIcon,
  FileMovedIcon,
  GrabberIcon,
  KeyIcon,
  ChecklistIcon,
  ListUnorderedIcon,
  PinIcon,
  PinSlashIcon,
  SearchIcon,
  ServerIcon,
  SlidersIcon,
  SyncIcon,
  TerminalIcon,
  TrashIcon,
  XIcon,
  ZapIcon,
  type IconComponent,
} from "@/ui/icons";
import { useAppContext } from "@/contexts/AppContext";
import { useThemeColor } from "@/contexts/ThemeContext";
import { SPACE } from "@/constants/tokens";
import { useTerminalSessions } from "@/contexts/TerminalSessionsContext";
import {
  useCapability,
  useHostFilters,
  useSettingsLinks,
} from "@/core/features";
import CredentialListModal from "@/screens/hosts/CredentialListModal";
import { HostActionSheet } from "@/screens/hosts/HostActionSheet";
import HostEditor from "@/screens/hosts/editor/HostEditor";
import { ParentHostSheet } from "@/screens/hosts/editor/ParentHostField";
import { QuickConnect } from "@/screens/hosts/QuickConnect";
import { SyncBanner } from "@/screens/hosts/SyncBanner";
import { ServerReachBanner } from "@/screens/home/ServerReachBanner";
import { HostList } from "@/screens/hosts/navigation/HostList";
import {
  DEFAULT_FILTERS,
  applyFilters,
  buildHostTree,
  collectAllTags,
  collectFolderPaths,
  collectMatchingFolderPaths,
  filterTreeByQuery,
  filtersActive,
  flattenTree,
  sortHostTree,
  type FilterState,
  type SortKey,
} from "@/screens/hosts/navigation/hostTree";
import {
  HOST_LIST_FIELDS,
  setHostListPrefs,
  useHostListPrefs,
} from "@/core/host-list-prefs";
import { useHostWrites } from "@/screens/hosts/useHostWrites";
import { useHostsData } from "@/screens/hosts/useHostsData";
import { useOpenHost } from "@/screens/hosts/useOpenHost";
import { MainScreen } from "@/screens/shell/MainScreen";
import type { SSHHost } from "@/types";
import {
  AddButton,
  Button,
  EmptyState,
  IconButton,
  LoadingState,
  MenuButton,
  Pane,
  PromptSheet,
  SearchBox,
  SectionLabel,
  Sheet,
  SheetBody,
  SheetRow,
  SettingRow,
  Switch,
  Text,
  useConfirm,
  ActionRow,
} from "@/ui";
import { useWindowInfo } from "@/utils/window-class";
import { isSshHost } from "@/utils/hosts";
import { useDebouncedValue, useStableCallback } from "@/utils/hooks";
import { toast } from "@/utils/toast";
import { t as tr } from "@/i18n";

const SORT_OPTIONS: { id: SortKey; label: string }[] = [
  { id: "default", label: tr("hosts.defaultYourOrder") },
  { id: "name-asc", label: tr("hosts.nameAZ") },
  { id: "name-desc", label: tr("hosts.nameZA") },
  { id: "ip-asc", label: tr("hosts.ipAscending") },
  { id: "ip-desc", label: tr("hosts.ipDescending") },
  { id: "status-online", label: tr("hosts.onlineFirst") },
  { id: "status-offline", label: tr("hosts.offlineFirst") },
  { id: "pinned", label: tr("hosts.pinnedFirst") },
];

const FILTER_GROUPS: {
  group: keyof FilterState;
  title: string;
  options: { value: string; label: string }[];
}[] = [
  {
    group: "status",
    title: tr("hosts.status"),
    options: [
      { value: "online", label: tr("hosts.online") },
      { value: "offline", label: tr("hosts.offline") },
      { value: "pinned", label: tr("hosts.pinned") },
    ],
  },
  {
    group: "protocol",
    title: tr("hosts.protocol"),
    options: [{ value: "ssh", label: "SSH" }],
  },
  { group: "features", title: tr("hosts.features"), options: [] },
];

const NO_SELECTION = new Set<number>();
const refusedDrop = () => toast.error(tr("hosts.hostsCanOnlyMoveInside"));

const STORAGE_SORT = "hostSortKey";
const STORAGE_FILTER = "hostFilterState";
const STORAGE_EXPANDED = "hostExpandedFolders";
const STORAGE_COLLAPSED_HOSTS = "hostCollapsedSubHosts";

/** Most terminals one bulk open starts, so a big selection can't flood the phone. */
export const BULK_OPEN_LIMIT = 8;

export default function Hosts() {
  const color = useThemeColor();
  const muted = color("fg-dim");
  const wide = useWindowInfo().isWide;
  const router = useRouter();
  const confirm = useConfirm();
  const { openAuthFlow } = useAppContext();
  const { navigateToSessions } = useTerminalSessions();
  const openHost = useOpenHost();
  const hostFilters = useHostFilters();
  const settingsLinks = useSettingsLinks();
  const canQuickConnect = useCapability("host.quickConnect");
  const data = useHostsData();
  const { repos, hosts, getHostStatus, metrics } = data;
  const writes = useHostWrites(repos);

  const [searchQuery, setSearchQuery] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("default");
  const [filterState, setFilterState] = useState<FilterState>(DEFAULT_FILTERS);
  const [expandedPaths, setExpandedPaths] = useState<Set<string>>(new Set());
  // Hosts whose sub-hosts are hidden. Sub-hosts show by default.
  const [collapsedHosts, setCollapsedHosts] = useState<Set<number>>(new Set());
  const [prefsLoaded, setPrefsLoaded] = useState(false);
  const [sheet, setSheet] = useState<"sort" | "filter" | "customize" | null>(
    null,
  );
  const listPrefs = useHostListPrefs();
  const [sheetHost, setSheetHost] = useState<SSHHost | null>(null);
  const [formHost, setFormHost] = useState<SSHHost | null>(null);
  const [formDraft, setFormDraft] = useState<Partial<SSHHost>>();
  const [formOpen, setFormOpen] = useState(false);
  const [quickConnectOpen, setQuickConnectOpen] = useState(false);
  const [credentialListOpen, setCredentialListOpen] = useState(false);
  const [selected, setSelected] = useState<Set<number> | null>(null);
  const [moving, setMoving] = useState(false);
  const [nesting, setNesting] = useState(false);
  const [reorder, setReorder] = useState(false);

  // Set once folders were opened or closed, so a reload keeps that choice.
  const expansionInitializedRef = useRef(false);

  const openCreate = useCallback(() => {
    setFormHost(null);
    setFormDraft(undefined);
    setFormOpen(true);
  }, []);

  const openEdit = useCallback((host: SSHHost) => {
    setFormHost(host);
    setFormDraft(undefined);
    setFormOpen(true);
  }, []);

  // The palette, Home and the sidebar link here with ?action=new, quick,
  // credentials, edit or menu. The last two have a host id and wait for the
  // hosts to load.
  const { action, id } = useLocalSearchParams<{
    action?: string;
    id?: string;
  }>();
  useEffect(() => {
    if (!action) return;
    if (action === "edit") {
      const host = hosts.find((h) => String(h.id) === id);
      if (!host && data.loading) return;
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (host) openEdit(host);
    } else if (action === "menu") {
      const host = hosts.find((h) => String(h.id) === id);
      if (!host && data.loading) return;

      if (host) setSheetHost(host);
    } else if (action === "new") openCreate();
    else if (action === "quick") setQuickConnectOpen(true);
    else if (action === "credentials") setCredentialListOpen(true);
    router.setParams({ action: undefined, id: undefined });
  }, [action, id, hosts, data.loading, openCreate, openEdit, router]);

  useEffect(() => {
    (async () => {
      try {
        const [savedSort, savedFilter, savedExpanded, savedCollapsed] =
          await Promise.all([
            AsyncStorage.getItem(STORAGE_SORT),
            AsyncStorage.getItem(STORAGE_FILTER),
            AsyncStorage.getItem(STORAGE_EXPANDED),
            AsyncStorage.getItem(STORAGE_COLLAPSED_HOSTS),
          ]);
        if (savedCollapsed) {
          setCollapsedHosts(new Set(JSON.parse(savedCollapsed) as number[]));
        }
        if (savedSort) setSortKey(savedSort as SortKey);
        if (savedFilter) setFilterState(JSON.parse(savedFilter) as FilterState);
        if (savedExpanded) {
          setExpandedPaths(new Set(JSON.parse(savedExpanded) as string[]));
          expansionInitializedRef.current = true;
        }
      } catch {
        // best effort
      } finally {
        setPrefsLoaded(true);
      }
    })();
  }, []);

  const tree = useMemo(
    () => buildHostTree(hosts, data.folderColors),
    [hosts, data.folderColors],
  );
  // Waits for typing to stop, so a big list is filtered once per word.
  const q = useDebouncedValue(searchQuery, 150).trim().toLowerCase();

  const filterGroups = useMemo(
    () =>
      FILTER_GROUPS.map((grp) => ({
        ...grp,
        options: [
          ...grp.options,
          ...hostFilters
            .filter((f) => f.group === grp.group)
            .map((f) => ({ value: f.value, label: f.label })),
        ],
      })),
    [hostFilters],
  );

  const visibleTree = useMemo(() => {
    const matchers = Object.fromEntries(
      hostFilters.map((f) => [f.value, f.matches]),
    );
    const known = new Set(["ssh", ...hostFilters.map((f) => f.value)]);
    const activeFilters = {
      ...filterState,
      protocol: filterState.protocol.filter((v) => known.has(v)),
      features: filterState.features.filter((v) => known.has(v)),
    };
    let nodes = applyFilters(tree, activeFilters, getHostStatus, matchers);
    nodes = filterTreeByQuery(nodes, q);
    return sortHostTree(nodes, sortKey, getHostStatus);
  }, [tree, filterState, q, sortKey, getHostStatus, hostFilters]);

  // Open every folder the first time hosts load.
  useEffect(() => {
    if (!prefsLoaded || expansionInitializedRef.current) return;
    if (tree.length === 0) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setExpandedPaths(new Set(collectFolderPaths(tree)));
    expansionInitializedRef.current = true;
  }, [prefsLoaded, tree]);

  // A search opens matching folders without changing the saved set.
  const effectiveExpanded = useMemo(() => {
    if (!q) return expandedPaths;
    const next = new Set(expandedPaths);
    collectMatchingFolderPaths(tree, q).forEach((p) => next.add(p));
    return next;
  }, [q, expandedPaths, tree]);

  // A search shows every matching sub-host.
  const rows = useMemo(
    () =>
      flattenTree(
        visibleTree,
        effectiveExpanded,
        q ? NO_SELECTION : collapsedHosts,
      ),
    [visibleTree, effectiveExpanded, q, collapsedHosts],
  );

  const toggleHost = useCallback((hostId: number) => {
    setCollapsedHosts((prev) => {
      const next = new Set(prev);
      if (next.has(hostId)) next.delete(hostId);
      else next.add(hostId);
      AsyncStorage.setItem(
        STORAGE_COLLAPSED_HOSTS,
        JSON.stringify([...next]),
      ).catch(() => {});
      return next;
    });
  }, []);

  const toggleFolder = useCallback((path: string) => {
    setExpandedPaths((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      AsyncStorage.setItem(STORAGE_EXPANDED, JSON.stringify([...next])).catch(
        () => {},
      );
      return next;
    });
  }, []);

  const saveFilters = (next: FilterState) => {
    setFilterState(next);
    AsyncStorage.setItem(STORAGE_FILTER, JSON.stringify(next)).catch(() => {});
  };
  const toggleFilter = (group: keyof FilterState, value: string) => {
    const arr = filterState[group] as string[];
    saveFilters({
      ...filterState,
      [group]: arr.includes(value)
        ? arr.filter((v) => v !== value)
        : [...arr, value],
    } as FilterState);
  };
  const changeSort = (key: SortKey) => {
    setSortKey(key);
    AsyncStorage.setItem(STORAGE_SORT, key).catch(() => {});
    setSheet(null);
  };

  const allTags = useMemo(() => collectAllTags(hosts), [hosts]);
  const isFilterActive = filtersActive(filterState);
  const filterLabel = (group: keyof FilterState, value: string) =>
    group === "tags"
      ? value
      : (filterGroups
          .find((g) => g.group === group)
          ?.options.find((o) => o.value === value)?.label ?? value);
  const chips = (Object.keys(filterState) as (keyof FilterState)[]).flatMap(
    (group) =>
      (filterState[group] as string[]).map((value) => ({ group, value })),
  );

  const getHostMetrics = useCallback(
    (hostId: number) => metrics[hostId],
    [metrics],
  );

  // Selection

  const selecting = selected !== null;
  const selectedHosts = useMemo(
    () => (selected ? hosts.filter((h) => selected.has(h.id)) : []),
    [hosts, selected],
  );
  const toggleSelected = (host: SSHHost) =>
    setSelected((prev) => {
      const next = new Set(prev ?? []);
      if (next.has(host.id)) next.delete(host.id);
      else next.add(host.id);
      return next;
    });

  /** Runs a write on the selected hosts this account owns. */
  const onOwn = async (
    run: (ids: number[]) => Promise<void>,
    done: string,
  ): Promise<void> => {
    const own = selectedHosts.filter((h) => !h.shared);
    const skipped = selectedHosts.length - own.length;
    try {
      if (own.length) await run(own.map((h) => h.id));
      toast.success(
        skipped
          ? tr("hosts.sharedLeftAsTheyAre", { done, count: skipped })
          : done,
      );
      setSelected(null);
    } catch (e: any) {
      toast.error(e?.message || tr("hosts.couldNotUpdateTheHosts"));
    }
  };

  const bulkPin = (pin: boolean) =>
    onOwn(
      (ids) => repos.hosts.bulkUpdate(ids, { pin }),
      pin ? tr("hosts.pinnedDone") : tr("hosts.unpinnedDone"),
    );

  const bulkMove = (folder: string) => {
    setMoving(false);
    void onOwn(
      (ids) => repos.hosts.bulkUpdate(ids, { folder }),
      folder.trim()
        ? tr("hosts.movedTo", { value: folder.trim() })
        : tr("hosts.movedOutOfFolders"),
    );
  };

  const bulkNest = (parentHostId: number) => {
    setNesting(false);
    const parent = hosts.find((h) => h.id === parentHostId);
    void onOwn(
      (ids) => repos.hosts.bulkUpdate(ids, { parentHostId }),
      tr("hosts.movedUnder", { value: parent?.name ?? tr("hosts.theHost") }),
    );
  };

  const bulkDelete = async () => {
    const own = selectedHosts.filter((h) => !h.shared);
    if (own.length === 0) {
      toast.error(tr("hosts.sharedHostsCanTBe"));
      return;
    }
    const ok = await confirm({
      title: tr("hosts.deleteHosts", { count: own.length }),
      description: own
        .slice(0, 5)
        .map((h) => h.name)
        .join(", "),
      confirmLabel: tr("hosts.delete2"),
    });
    if (!ok) return;
    await onOwn(async (ids) => {
      for (const id of ids) await repos.hosts.remove(id);
    }, tr("hosts.deletedDone"));
  };

  const bulkOpen = async () => {
    const ssh = selectedHosts.filter(isSshHost).slice(0, BULK_OPEN_LIMIT);
    if (ssh.length === 0) {
      toast.error(tr("hosts.noneOfTheseHostsOpen"));
      return;
    }
    setSelected(null);
    for (const host of ssh) await navigateToSessions(host);
  };

  // Single host actions

  const tapHost = useStableCallback((host: SSHHost) => {
    if (selecting) {
      toggleSelected(host);
      return;
    }
    if (reorder) return;
    void openHost(host).then((opened) => !opened && setSheetHost(host));
  });

  const openAddSubHost = (parent: SSHHost) => {
    setFormHost(null);
    setFormDraft({ parentHostId: parent.id });
    setFormOpen(true);
  };

  const startReorder = () => {
    if (sortKey !== "default" || q || isFilterActive) {
      toast.error(tr("hosts.reorderWorksWithTheDefault"));
      return;
    }
    setSelected(null);
    setReorder(true);
  };

  const saveOrder = async (positions: { id: number; sortOrder: number }[]) => {
    try {
      await repos.hosts.reorder(positions);
    } catch (e: any) {
      toast.error(e?.message || tr("hosts.couldNotSaveTheOrder"));
    }
  };

  // Hosts can be imported from a feature's settings screen, when one is there.
  const importLink = settingsLinks.find((l) => /import/i.test(l.label));

  const noHosts = hosts.length === 0;
  const emptyList = noHosts ? (
    <EmptyState
      icon={ServerIcon}
      title={tr("hosts.noHostsYet")}
      hint={tr("hosts.addAHostToConnect")}
      action={
        <View className="items-center gap-2">
          {/* The action row above has the main button. */}
          <AddButton variant="normal" onPress={openCreate}>
            {tr("hosts.addHost")}
          </AddButton>
          {canQuickConnect ? (
            <Button variant="normal" onPress={() => setQuickConnectOpen(true)}>
              {tr("hosts.quickConnect2")}
            </Button>
          ) : null}
          {importLink ? (
            <Button
              variant="ghost"
              onPress={() => router.push(importLink.href as never)}
              icon={<DownloadIcon />}
            >
              {importLink.label}
            </Button>
          ) : null}
          <Button variant="ghost" onPress={() => openAuthFlow("server")}>
            {tr("hosts.linkAServer")}
          </Button>
        </View>
      }
    />
  ) : (
    <EmptyState
      icon={SearchIcon}
      title={tr("hosts.noHostsMatch")}
      action={
        <Button
          variant="normal"
          onPress={() => {
            setSearchQuery("");
            saveFilters(DEFAULT_FILTERS);
          }}
        >
          {tr("hosts.clearSearchAndFilters")}
        </Button>
      }
    />
  );

  const listHeader = (
    <View>
      <ServerReachBanner />
      <SyncBanner />
    </View>
  );

  const menuItems = [
    {
      id: "select",
      label: tr("hosts.selectHosts"),
      icon: ChecklistIcon,
      onPress: () => {
        setReorder(false);
        setSelected(new Set());
      },
    },
    {
      id: "reorder",
      label: tr("hosts.reorderHosts"),
      icon: GrabberIcon,
      onPress: startReorder,
    },
    {
      id: "sort",
      label: tr("hosts.sortHosts"),
      icon: SortDescIcon,
      onPress: () => setSheet("sort"),
    },
    {
      id: "customize",
      label: tr("hosts.customizeList"),
      icon: SlidersIcon,
      onPress: () => setSheet("customize"),
    },
    {
      id: "credentials",
      label: tr("hosts.credentials2"),
      icon: KeyIcon,
      separated: true,
      onPress: () => setCredentialListOpen(true),
    },
    {
      id: "refresh",
      label: tr("hosts.refresh"),
      icon: SyncIcon,
      onPress: data.refresh,
    },
  ];

  return (
    <MainScreen
      overlay={
        <>
          <HostEditor
            visible={formOpen}
            host={formHost}
            draft={formDraft}
            onClose={() => setFormOpen(false)}
            onSaved={() => setFormOpen(false)}
          />
          <CredentialListModal
            visible={credentialListOpen}
            onClose={() => setCredentialListOpen(false)}
          />
        </>
      }
    >
      <ActionRow fit>
        <AddButton onPress={openCreate}>{tr("hosts.addHost")}</AddButton>
        {canQuickConnect ? (
          wide ? (
            <Button
              variant="normal"
              icon={<ZapIcon />}
              onPress={() => setQuickConnectOpen(true)}
            >
              {tr("hosts.quickConnect2")}
            </Button>
          ) : (
            <IconButton
              icon={ZapIcon}
              variant="normal"
              label={tr("hosts.quickConnect2")}
              onPress={() => setQuickConnectOpen(true)}
            />
          )
        ) : null}
        <View className="min-w-0 flex-1 flex-row justify-end">
          <View className="min-w-0 max-w-form-width flex-1">
            <SearchBox
              placeholder={tr("hosts.filterHosts")}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
          </View>
        </View>
        <IconButton
          icon={FilterIcon}
          label={tr("hosts.filters")}
          variant={isFilterActive ? "normal" : "ghost"}
          onPress={() => setSheet("filter")}
        />
        <MenuButton items={menuItems} label={tr("hosts.more")} />
      </ActionRow>
      {reorder ? (
        <Pane edge="bottom" className="flex-row items-center gap-2 px-3 py-1">
          <GrabberIcon color={muted} />
          <Text className="flex-1 text-small text-fg-dim">
            {tr("hosts.dragAHostByIts")}
          </Text>
          <Button variant="normal" onPress={() => setReorder(false)}>
            {tr("hosts.done")}
          </Button>
        </Pane>
      ) : chips.length > 0 ? (
        <Pane edge="bottom">
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: SPACE[2], padding: SPACE[2] }}
          >
            {chips.map(({ group, value }) => (
              <Button
                key={`${group}:${value}`}
                variant="normal"
                size="sm"
                icon={<XIcon />}
                onPress={() => toggleFilter(group, value)}
                accessibilityLabel={tr("hosts.removeFilter", {
                  value: filterLabel(group, value),
                })}
              >
                {filterLabel(group, value)}
              </Button>
            ))}
          </ScrollView>
        </Pane>
      ) : null}

      {data.loading ? (
        <Pane className="flex-1">
          <LoadingState className="flex-1" label={tr("hosts.loadingHosts")} />
        </Pane>
      ) : (
        <Pane className="flex-1">
          <HostList
            rows={rows}
            getHostStatus={getHostStatus}
            getHostMetrics={getHostMetrics}
            onToggleFolder={toggleFolder}
            onToggleHost={toggleHost}
            onHostPress={tapHost}
            onHostMenu={setSheetHost}
            selecting={selecting}
            selected={selected ?? NO_SELECTION}
            reorder={reorder}
            onReorder={saveOrder}
            onRefusedDrop={refusedDrop}
            refreshControl={
              <RefreshControl
                refreshing={data.refreshing}
                onRefresh={data.refresh}
                tintColor={muted}
                colors={[muted]}
              />
            }
            header={listHeader}
            empty={emptyList}
          />
        </Pane>
      )}

      {selecting ? (
        <SelectionBar
          count={selectedHosts.length}
          onPin={() => bulkPin(true)}
          onUnpin={() => bulkPin(false)}
          onMove={() => setMoving(true)}
          onNest={() => setNesting(true)}
          onOpen={bulkOpen}
          onDelete={bulkDelete}
          onCancel={() => setSelected(null)}
        />
      ) : null}

      <HostActionSheet
        host={sheetHost}
        status={sheetHost ? getHostStatus(sheetHost.id) : "unknown"}
        metrics={sheetHost ? metrics[sheetHost.id] : undefined}
        visible={sheetHost !== null}
        onClose={() => setSheetHost(null)}
        onEdit={openEdit}
        onClone={writes.clone}
        onDelete={writes.remove}
        onTogglePin={writes.togglePin}
        onSelect={(host) => setSelected(new Set([host.id]))}
        onAddSubHost={openAddSubHost}
      />

      <ParentHostSheet
        visible={nesting}
        title={tr("hosts.moveUnderAHost")}
        hosts={hosts}
        moving={selectedHosts.filter((h) => !h.shared).map((h) => h.id)}
        onPick={bulkNest}
        onClose={() => setNesting(false)}
      />

      <PromptSheet
        visible={moving}
        title={tr("hosts.moveToFolder")}
        description={tr("hosts.leaveItEmptyToTake")}
        placeholder={tr("hosts.folderLikeProdWeb")}
        confirmLabel={tr("hosts.move")}
        validate={() => true}
        onSubmit={bulkMove}
        onCancel={() => setMoving(false)}
      />

      <Sheet
        visible={sheet === "customize"}
        onClose={() => setSheet(null)}
        title={tr("hosts.customizeList")}
        description={tr("hosts.chooseWhatEachHostRow")}
        scroll
      >
        <SheetBody className="gap-0">
          {HOST_LIST_FIELDS.map((f, i) => (
            <SettingRow
              key={f.key}
              label={f.label}
              description={f.description}
              last={i === HOST_LIST_FIELDS.length - 1}
            >
              <Switch
                checked={listPrefs[f.key]}
                disabled={f.dependsOnAddress && !listPrefs.showAddress}
                accessibilityLabel={f.label}
                onChange={(v) => void setHostListPrefs({ [f.key]: v })}
              />
            </SettingRow>
          ))}
          <Text className="pt-3 text-small text-fg-dim">
            {tr("hosts.rowDensityFollowsSettingsAppearance")}
          </Text>
        </SheetBody>
      </Sheet>

      <Sheet
        visible={sheet === "sort"}
        onClose={() => setSheet(null)}
        title={tr("hosts.sortHosts")}
        scroll
      >
        {SORT_OPTIONS.map((opt) => (
          <SheetRow
            key={opt.id}
            label={opt.label}
            selected={sortKey === opt.id}
            onPress={() => changeSort(opt.id)}
          />
        ))}
      </Sheet>

      <Sheet
        visible={sheet === "filter"}
        onClose={() => setSheet(null)}
        title={tr("hosts.filters")}
        scroll
      >
        {isFilterActive ? (
          <SheetRow
            icon={<XIcon color={color("accent")} />}
            label={tr("hosts.clearAllFilters")}
            onPress={() => saveFilters(DEFAULT_FILTERS)}
          />
        ) : null}
        {[
          ...filterGroups,
          ...(allTags.length
            ? [
                {
                  group: "tags" as const,
                  title: tr("hosts.tags"),
                  options: allTags.map((t) => ({ value: t, label: t })),
                },
              ]
            : []),
        ].map((grp) => (
          <View key={grp.group}>
            <View className="px-3 pt-3">
              <SectionLabel>{grp.title}</SectionLabel>
            </View>
            {grp.options.map((opt) => (
              <SheetRow
                key={opt.value}
                label={opt.label}
                selected={(filterState[grp.group] as string[]).includes(
                  opt.value,
                )}
                onPress={() => toggleFilter(grp.group, opt.value)}
              />
            ))}
          </View>
        ))}
      </Sheet>

      <QuickConnect
        visible={quickConnectOpen}
        onClose={() => setQuickConnectOpen(false)}
      />
    </MainScreen>
  );
}

/** The bar for what to do with the selected hosts. */
function SelectionBar({
  count,
  onPin,
  onUnpin,
  onMove,
  onNest,
  onOpen,
  onDelete,
  onCancel,
}: {
  count: number;
  onPin: () => void;
  onUnpin: () => void;
  onMove: () => void;
  onNest: () => void;
  onOpen: () => void;
  onDelete: () => void;
  onCancel: () => void;
}) {
  const disabled = count === 0;
  const actions: [string, IconComponent, () => void, boolean?][] = [
    [tr("hosts.openTerminals"), TerminalIcon, onOpen],
    [tr("hosts.pin"), PinIcon, onPin],
    [tr("hosts.unpin"), PinSlashIcon, onUnpin],
    [tr("hosts.moveToFolder"), FileMovedIcon, onMove],
    [tr("hosts.moveUnderAHost"), ListUnorderedIcon, onNest],
    [tr("hosts.delete2"), TrashIcon, onDelete, true],
  ];
  return (
    <Pane
      tone="frame"
      edge="top"
      className="flex-row flex-wrap items-center gap-1 px-2 py-1"
    >
      <IconButton
        icon={XIcon}
        label={tr("hosts.stopSelecting")}
        onPress={onCancel}
      />
      <Text weight="strong" className="flex-1 text-normal">
        {tr("hosts.selected", { count })}
      </Text>
      {actions.map(([label, icon, onPress, danger]) => (
        <IconButton
          key={label}
          icon={icon}
          label={label}
          variant={danger ? "danger" : "ghost"}
          disabled={disabled}
          onPress={onPress}
        />
      ))}
    </Pane>
  );
}
