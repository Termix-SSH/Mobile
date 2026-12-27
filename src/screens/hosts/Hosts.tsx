import { useCallback, useEffect, useState } from "react";
import { RefreshControl, ScrollView, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  CodescanIcon,
  SortDescIcon,
  FilterIcon,
  GrabberIcon,
  KeyIcon,
  ChecklistIcon,
  SlidersIcon,
  SyncIcon,
  XIcon,
  ZapIcon,
} from "@/ui/icons";
import { useThemeColor } from "@/contexts/ThemeContext";
import { SPACE } from "@/constants/tokens";
import { useCapability } from "@/core/features";
import CredentialListModal from "@/screens/hosts/CredentialListModal";
import { HostActionSheet } from "@/screens/hosts/HostActionSheet";
import HostEditor from "@/screens/hosts/editor/HostEditor";
import { ParentHostSheet } from "@/screens/hosts/editor/ParentHostField";
import { HostListSheets, type HostSheet } from "@/screens/hosts/HostListSheets";
import { NoHosts, NoMatches } from "@/screens/hosts/HostsEmpty";
import { filterLabel } from "@/screens/hosts/list-options";
import { QuickConnect } from "@/screens/hosts/QuickConnect";
import { SelectionBar } from "@/screens/hosts/SelectionBar";
import { SyncBanner } from "@/screens/hosts/SyncBanner";
import { ServerReachBanner } from "@/screens/home/ServerReachBanner";
import { HostList } from "@/screens/hosts/navigation/HostList";
import { NO_SELECTION, useHostListView } from "@/screens/hosts/useHostListView";
import { useHostSelection } from "@/screens/hosts/useHostSelection";
import { useHostWrites } from "@/screens/hosts/useHostWrites";
import { useHostsData } from "@/screens/hosts/useHostsData";
import { useOpenHost } from "@/screens/hosts/useOpenHost";
import { MainScreen } from "@/screens/shell/MainScreen";
import { canScanQr } from "@/core/distribution";
import { takeHostForm, type HostFormRequest } from "@/core/links/host-form";
import { readHostCode } from "@/core/links/host-code";
import type { SessionLink } from "@/core/links/session-link";
import { ScanSheet } from "@/features/host-transfer/ScanSheet";
import type { SSHHost } from "@/types";
import {
  AddButton,
  Button,
  IconButton,
  LoadingState,
  MenuButton,
  Pane,
  PromptSheet,
  SearchBox,
  Text,
  ActionRow,
} from "@/ui";
import { useWindowInfo } from "@/utils/window-class";
import { useStableCallback } from "@/utils/hooks";
import { toast } from "@/utils/toast";
import { t as tr } from "@/i18n";
import { toUserMessage } from "@/core/errors";

export { BULK_OPEN_LIMIT } from "@/screens/hosts/useHostSelection";

const refusedDrop = () => toast.error(tr("hosts.hostsCanOnlyMoveInside"));

export default function Hosts() {
  const color = useThemeColor();
  const muted = color("fg-dim");
  const wide = useWindowInfo().isWide;
  const router = useRouter();
  const openHost = useOpenHost();
  const canQuickConnect = useCapability("host.quickConnect");
  const data = useHostsData();
  const { repos, hosts, getHostStatus, metrics } = data;
  const writes = useHostWrites(repos);

  const [sheet, setSheet] = useState<HostSheet>(null);
  const [sheetHost, setSheetHost] = useState<SSHHost | null>(null);
  const [formHost, setFormHost] = useState<SSHHost | null>(null);
  const [formDraft, setFormDraft] = useState<Partial<SSHHost>>();
  const [formOpen, setFormOpen] = useState(false);
  const [quickConnectOpen, setQuickConnectOpen] = useState(false);
  const [quickStart, setQuickStart] = useState<SessionLink>();
  const [scanning, setScanning] = useState(false);
  const [credentialListOpen, setCredentialListOpen] = useState(false);
  const [reorder, setReorder] = useState(false);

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

  // From a link or a QR code: the form opens filled in, nothing is saved.
  const openFilled = useCallback((request: HostFormRequest) => {
    if (request.form === "quick") {
      setQuickStart(request.link);
      setQuickConnectOpen(true);
      return;
    }
    setFormHost(null);
    setFormDraft(request.draft);
    setFormOpen(true);
    toast.info(tr("hosts.filledFromALink"));
  }, []);

  const openQuickConnect = useCallback(() => {
    setQuickStart(undefined);
    setQuickConnectOpen(true);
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
    else if (action === "quick") openQuickConnect();
    else if (action === "link") {
      const request = takeHostForm();
      if (request && (formOpen || quickConnectOpen)) {
        toast.error(tr("hosts.closeTheOpenFormFirst"));
      } else if (request) openFilled(request);
    } else if (action === "credentials") setCredentialListOpen(true);
    router.setParams({ action: undefined, id: undefined });
  }, [
    action,
    id,
    hosts,
    data.loading,
    formOpen,
    quickConnectOpen,
    openCreate,
    openEdit,
    openFilled,
    openQuickConnect,
    router,
  ]);

  const view = useHostListView({
    hosts,
    folderColors: data.folderColors,
    getHostStatus,
  });
  const {
    searchQuery,
    setSearchQuery,
    q,
    sortKey,
    filterGroups,
    isFilterActive,
    chips,
    toggleFilter,
    rows,
    toggleHost,
    toggleFolder,
  } = view;

  const getHostMetrics = useCallback(
    (hostId: number) => metrics[hostId],
    [metrics],
  );

  const selection = useHostSelection({ hosts, repos });
  const {
    selected,
    setSelected,
    selecting,
    selectedHosts,
    toggleSelected,
    moving,
    setMoving,
    nesting,
    setNesting,
  } = selection;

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
      toast.error(toUserMessage(e, tr("hosts.couldNotSaveTheOrder")));
    }
  };

  const emptyList =
    hosts.length === 0 ? (
      <NoHosts
        onAddHost={openCreate}
        onQuickConnect={canQuickConnect ? openQuickConnect : undefined}
      />
    ) : (
      <NoMatches
        onClear={() => {
          view.setSearchQuery("");
          view.clearFilters();
        }}
      />
    );

  const listHeader = (
    <View>
      <ServerReachBanner />
      <SyncBanner />
    </View>
  );

  const menuItems = [
    ...(canScanQr
      ? [
          {
            id: "scan",
            label: tr("hosts.scanAHostCode"),
            icon: CodescanIcon,
            onPress: () => setScanning(true),
          },
        ]
      : []),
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
              onPress={openQuickConnect}
            >
              {tr("hosts.quickConnect2")}
            </Button>
          ) : (
            <IconButton
              icon={ZapIcon}
              variant="normal"
              label={tr("hosts.quickConnect2")}
              onPress={openQuickConnect}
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
                  value: filterLabel(filterGroups, group, value),
                })}
              >
                {filterLabel(filterGroups, group, value)}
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
          onPin={() => selection.bulkPin(true)}
          onUnpin={() => selection.bulkPin(false)}
          onMove={() => setMoving(true)}
          onNest={() => setNesting(true)}
          onOpen={selection.bulkOpen}
          onDelete={selection.bulkDelete}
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

      {canScanQr ? (
        <ScanSheet
          visible={scanning}
          onClose={() => setScanning(false)}
          onScanned={(text) => {
            setScanning(false);
            const draft = readHostCode(text);
            if (draft) openFilled({ form: "add", draft });
            else toast.error(tr("hosts.notAHostCode"));
          }}
        />
      ) : null}

      <ParentHostSheet
        visible={nesting}
        title={tr("hosts.moveUnderAHost")}
        hosts={hosts}
        moving={selectedHosts.filter((h) => !h.shared).map((h) => h.id)}
        onPick={selection.bulkNest}
        onClose={() => setNesting(false)}
      />

      <PromptSheet
        visible={moving}
        title={tr("hosts.moveToFolder")}
        description={tr("hosts.leaveItEmptyToTake")}
        placeholder={tr("hosts.folderLikeProdWeb")}
        confirmLabel={tr("hosts.move")}
        validate={() => true}
        onSubmit={selection.bulkMove}
        onCancel={() => setMoving(false)}
      />

      <HostListSheets
        sheet={sheet}
        onClose={() => setSheet(null)}
        view={view}
      />

      <QuickConnect
        visible={quickConnectOpen}
        start={quickStart}
        onClose={() => setQuickConnectOpen(false)}
      />
    </MainScreen>
  );
}
