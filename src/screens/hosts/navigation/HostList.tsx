import { memo, useCallback, useMemo } from "react";
import {
  FlatList,
  View,
  type ListRenderItem,
  type RefreshControlProps,
} from "react-native";
import { type RenderItemParams } from "react-native-draggable-flatlist";
import { DragList } from "@/ui/DragList";
import {
  ChevronDownIcon,
  ChevronRightIcon,
  FileDirectoryFillIcon,
  FileDirectoryIcon,
} from "@/ui/icons";
import { useThemeColor } from "@/contexts/ThemeContext";
import { SPACE } from "@/constants/tokens";
import { useHostBadges, useHostRowData } from "@/core/features";
import { useHostListPrefs } from "@/core/host-list-prefs";
import { useUiPrefs } from "@/core/ui-prefs";
import type { SSHHost } from "@/types";
import { NavRow } from "@/ui";
import Host, { type HostMetrics } from "./Host";
import {
  folderCountMap,
  folderLabel,
  reorderInFolder,
  stepInFolder,
  type GetHostStatus,
  type HostListRow,
} from "./hostTree";
import { t } from "@/i18n";

const FolderRow = memo(function FolderRow({
  row,
  total,
  online,
  onToggle,
}: {
  row: Extract<HostListRow, { kind: "folder" }>;
  total: number;
  online: number;
  onToggle: (path: string) => void;
}) {
  const color = useThemeColor();
  const { node, open } = row;
  const FolderShape = node.color ? FileDirectoryFillIcon : FileDirectoryIcon;
  const Chevron = open ? ChevronDownIcon : ChevronRightIcon;
  return (
    <NavRow
      group
      depth={row.depth}
      label={folderLabel(node.name)}
      note={online > 0 ? `${online}/${total}` : `0/${total}`}
      icon={
        <View className="flex-row items-center gap-1">
          <Chevron color={color("fg-dim")} />
          <FolderShape
            color={node.color ?? color(open ? "accent" : "fg-dim")}
          />
        </View>
      }
      onPress={() => onToggle(node.path)}
      accessibilityLabel={t("hosts.navigation.hostList.folderHosts", {
        name: folderLabel(node.name),
        total,
      })}
      accessibilityState={{ expanded: open }}
    />
  );
});

const keyOf = (row: HostListRow) => row.key;

/**
 * The host tree as one list. Folders and hosts with sub-hosts open and close
 * in place; in reorder mode the grip drags a host inside its folder.
 */
export function HostList({
  rows,
  getHostStatus,
  getHostMetrics,
  onToggleFolder,
  onToggleHost,
  onHostPress,
  onHostMenu,
  selecting,
  selected,
  reorder,
  onReorder,
  onRefusedDrop,
  refreshControl,
  header,
  empty,
}: {
  rows: HostListRow[];
  getHostStatus: GetHostStatus;
  getHostMetrics: (id: number) => HostMetrics | undefined;
  onToggleFolder: (path: string) => void;
  /** Shows or hides a host's sub-hosts. */
  onToggleHost: (hostId: number) => void;
  onHostPress: (host: SSHHost) => void;
  /** The row's button, a long press or a right click. */
  onHostMenu: (host: SSHHost) => void;
  selecting: boolean;
  selected: Set<number>;
  reorder: boolean;
  onReorder: (positions: { id: number; sortOrder: number }[]) => void;
  onRefusedDrop: () => void;
  refreshControl?: React.ReactElement<RefreshControlProps>;
  header?: React.ReactElement;
  empty?: React.ReactElement;
}) {
  const badges = useHostBadges();
  const rowData = useHostRowData();
  const prefs = useHostListPrefs();
  const compact = useUiPrefs().density === "compact";
  // Counted once per change, not once per folder row per render.
  const counts = useMemo(
    () =>
      folderCountMap(
        rows.flatMap((r) =>
          r.kind === "folder" && r.depth === 0 ? [r.node] : [],
        ),
        getHostStatus,
      ),
    [rows, getHostStatus],
  );

  const renderRow = useCallback(
    (item: HostListRow, drag?: () => void, isActive = false) => {
      if (item.kind === "folder") {
        const c = counts.get(item.node.path);
        return (
          <FolderRow
            row={item}
            total={c?.total ?? 0}
            online={c?.online ?? 0}
            onToggle={onToggleFolder}
          />
        );
      }
      return (
        <Host
          host={item.host}
          depth={item.depth}
          status={getHostStatus(item.host.id)}
          metrics={getHostMetrics(item.host.id)}
          prefs={prefs}
          compact={compact}
          onPress={onHostPress}
          onMenu={selecting || reorder ? undefined : onHostMenu}
          selecting={selecting}
          selected={selected.has(item.host.id)}
          onDrag={reorder ? drag : undefined}
          onStep={
            reorder
              ? (by) => {
                  const positions = stepInFolder(rows, item.key, by);
                  if (positions) onReorder(positions);
                  else onRefusedDrop();
                }
              : undefined
          }
          dragging={isActive}
          badges={badges}
          rowData={rowData}
          subHosts={item.subHosts}
          open={item.open}
          onToggleSubHosts={onToggleHost}
        />
      );
    },
    [
      badges,
      rowData,
      compact,
      counts,
      getHostMetrics,
      getHostStatus,
      onHostMenu,
      onHostPress,
      onToggleFolder,
      onToggleHost,
      prefs,
      reorder,
      rows,
      onReorder,
      onRefusedDrop,
      selected,
      selecting,
    ],
  );

  const renderDraggable = useCallback(
    ({ item, drag, isActive }: RenderItemParams<HostListRow>) =>
      renderRow(item, drag, isActive),
    [renderRow],
  );
  const renderItem = useCallback<ListRenderItem<HostListRow>>(
    ({ item }) => renderRow(item),
    [renderRow],
  );

  // The drag list measures every row, so it is only used while reordering.
  if (!reorder) {
    return (
      <FlatList
        data={rows}
        keyExtractor={keyOf}
        renderItem={renderItem}
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: SPACE[6] * 3 }}
        showsVerticalScrollIndicator={false}
        refreshControl={refreshControl}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        initialNumToRender={16}
        maxToRenderPerBatch={16}
        windowSize={9}
      />
    );
  }

  return (
    <DragList
      data={rows}
      keyExtractor={keyOf}
      renderItem={renderDraggable}
      containerStyle={{ flex: 1 }}
      contentContainerStyle={{ paddingBottom: SPACE[6] * 3 }}
      showsVerticalScrollIndicator={false}

      ListHeaderComponent={header}
      ListEmptyComponent={empty}
      activationDistance={0}
      onDragEnd={({ data, from, to }) => {
        if (from === to) return;
        const positions = reorderInFolder(rows, data, rows[from].key);
        if (positions) onReorder(positions);
        else onRefusedDrop();
      }}
    />
  );
}
