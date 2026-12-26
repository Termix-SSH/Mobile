import { saveSetting } from "@/utils/save-setting";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, RefreshControl, ScrollView, View } from "react-native";
import { useFocusEffect } from "expo-router";
import {
  ScaleDecorator,
  type RenderItemParams,
} from "react-native-draggable-flatlist";
import { DragList } from "@/ui/DragList";
import { GrabberIcon, PencilIcon } from "@/ui/icons";
import { SPACE } from "@/constants/tokens";
import { useThemeColor } from "@/contexts/ThemeContext";
import { useAccounts } from "@/core/accounts";
import { useLiveList, useRepositories } from "@/core/data/hooks";
import { useHomeCards } from "@/core/features/hooks";
import type {
  FeatureContext,
  HomeCardDef,
  HomeCardInstance,
} from "@/core/features/types";
import { useHostStatuses } from "@/core/status";
import { HostActionSheet } from "@/screens/hosts/HostActionSheet";
import { useOpenHost, useOpenHostAs } from "@/screens/hosts/useOpenHost";
import { MainScreen } from "@/screens/shell/MainScreen";
import { openTab } from "@/screens/shell/navigate";
import { onShowcaseRequest } from "@/showcase/requests";
import type { SSHHost } from "@/types";
import {
  ActionRow,
  AddButton,
  Button,
  CardGrid,
  Switch,
  IconButton,
  ListRow,
  Pane,
  Text,
  useConfirm,
} from "@/ui";
import { useBottomInset } from "@/ui/bottom-inset";
import { useWindowInfo } from "@/utils/window-class";
import { CORE_HOME_CARDS } from "./cards";
import { COLUMN_GAP, homeColumns, type Row } from "./columns";
import { HomeDataContext, type HomeData } from "./HomeData";
import {
  mergeLayout,
  resolveLayout,
  saveHomeLayout,
  useHomeLayout,
  type HomeEntry,
  type HomeLayout,
  type HomeSlot,
} from "./layout";
import { ServerReachBanner } from "./ServerReachBanner";
import { t } from "@/i18n";
import { useHostWrites } from "@/screens/hosts/useHostWrites";

export { pinnedHosts } from "./cards";

/** A card that can sit on Home: one card def, or one instance of it. */
export interface CardEntry extends HomeEntry {
  def: HomeCardDef;
  title: string;
  instance?: string;
}

/** Every card Home can show for this account, instances filled in. */
export function useCardEntries(
  ctx: FeatureContext,
  featureCards: HomeCardDef[],
  refreshKey: number,
): CardEntry[] {
  const defs = useMemo(
    () =>
      [
        ...CORE_HOME_CARDS.filter((c) => c.isAvailable?.(ctx) ?? true),
        ...featureCards,
      ].sort((a, b) => a.order - b.order),
    [ctx, featureCards],
  );
  const [instances, setInstances] = useState<
    Record<string, HomeCardInstance[]>
  >({});

  useEffect(() => {
    let live = true;
    for (const def of defs) {
      if (!def.instances) continue;
      def
        .instances(ctx)
        .then((list) => {
          if (live) setInstances((prev) => ({ ...prev, [def.id]: list }));
        })
        .catch(() => {
          // Keeps the last list when the source can't be reached.
        });
    }
    return () => {
      live = false;
    };
  }, [defs, ctx, refreshKey]);

  return useMemo(
    () =>
      defs.flatMap((def): CardEntry[] => {
        const defaultOn = def.defaultOn ?? true;
        if (!def.instances) {
          return [
            { key: def.id, order: def.order, defaultOn, def, title: def.title },
          ];
        }
        return (instances[def.id] ?? []).map((inst, index) => ({
          key: `${def.id}:${inst.key}`,
          order: def.order + index / 1000,
          defaultOn: inst.defaultOn ?? defaultOn,
          def,
          title: inst.title || def.title,
          instance: inst.key,
        }));
      }),
    [defs, instances],
  );
}

/** The Home dashboard: cards the user can reorder and hide. */
export default function Home() {
  const repos = useRepositories();
  const { active: account } = useAccounts();
  const confirm = useConfirm();
  const openHostRaw = useOpenHost();
  const openHostAsRaw = useOpenHostAs();
  const win = useWindowInfo();
  const bottom = useBottomInset();
  // Where the card row sits in the window, to line the columns up with a fold.
  const rowRef = useRef<View>(null);
  const [row, setRow] = useState<Row | null>(null);
  const measureRow = useCallback(
    () =>
      rowRef.current?.measureInWindow((x, _y, w) =>
        setRow((prev) =>
          prev && prev.x === x && prev.width === w ? prev : { x, width: w },
        ),
      ),
    [],
  );
  // The rail can move or the fold can bend without the row's own size changing.
  useEffect(() => {
    measureRow();
  }, [
    measureRow,
    win.fold?.axis,
    win.fold?.start,
    win.fold?.end,
    win.fold?.active,
    win.width,
    win.height,
    win.verticalBar,
  ]);
  const columnLayout = homeColumns(win.canSplit, row, win.fold);
  const firstWidth =
    columnLayout.fold?.first ?? (row ? (row.width - COLUMN_GAP) / 2 : 0);
  const columnGap = columnLayout.fold?.gap ?? COLUMN_GAP;
  const [focused, setFocused] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [editing, setEditing] = useState<HomeSlot[] | null>(null);
  const [sheetHost, setSheetHost] = useState<SSHHost | null>(null);
  const hosts = useLiveList(repos.hosts, () => repos.hosts.list(), [repos]);
  const statuses = useHostStatuses(account.id, hosts.data, {
    active: focused,
    refreshKey,
  });
  const { ctx, cards: featureCards } = useHomeCards();
  const entries = useCardEntries(ctx, featureCards, refreshKey);
  const { layout, loaded } = useHomeLayout(account.id);
  const placed = useMemo(
    () => resolveLayout(layout, entries),
    [layout, entries],
  );
  const byKey = useMemo(
    () => new Map(entries.map((e) => [e.key, e])),
    [entries],
  );

  // Cards only poll while Home is the screen in front.
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );

  const openHost = useCallback(
    (host: SSHHost) =>
      void openHostRaw(host).then((opened) => !opened && setSheetHost(host)),
    [openHostRaw],
  );
  const openHostAs = useCallback(
    (host: SSHHost, serverTabType: string) =>
      void openHostAsRaw(host, serverTabType).then(
        (opened) => !opened && openHost(host),
      ),
    [openHostAsRaw, openHost],
  );
  const data: HomeData = useMemo(
    () => ({
      hosts: hosts.data,
      hostsLoading: hosts.loading,
      statuses,
      openHost,
      openHostAs,
      showHostMenu: setSheetHost,
    }),
    [hosts.data, hosts.loading, statuses, openHost, openHostAs],
  );

  // The Hosts screen owns the editor.
  const edit = (host: SSHHost) => {
    setSheetHost(null);
    openTab(`/(tabs)/hosts?action=edit&id=${host.id}`);
  };
  const writes = useHostWrites(repos);
  const refresh = () => {
    setRefreshing(true);
    setRefreshKey((k) => k + 1);
    setTimeout(() => setRefreshing(false), 600);
  };

  const startEditing = () =>
    setEditing(placed.map((p) => ({ key: p.entry.key, hidden: p.hidden })));
  const save = (next: HomeLayout | null) => {
    setEditing(null);
    saveSetting(saveHomeLayout(account.id, next));
  };
  const finishEditing = () => {
    if (editing) save(mergeLayout(layout, editing));
  };
  const resetLayout = async () => {
    const ok = await confirm({
      title: t("home.resetHome"),
      description: t("home.cardsGoBackToThe"),
      confirmLabel: t("home.reset"),
    });
    if (ok) save(null);
  };

  // Preview shots open edit mode without a tap.
  useEffect(
    () =>
      onShowcaseRequest("editHome", () =>
        setEditing(placed.map((p) => ({ key: p.entry.key, hidden: p.hidden }))),
      ),
    [placed],
  );

  const visible = placed.filter((p) => !p.hidden);
  const renderCard = ({ entry }: { entry: CardEntry }) => {
    const Card = entry.def.component;
    return (
      <Card
        key={`${account.id}:${entry.key}`}
        accountId={account.id}
        active={focused}
        refreshKey={refreshKey}
        instance={entry.instance}
      />
    );
  };
  return (
    <MainScreen>
      <HomeDataContext.Provider value={data}>
        {editing ? (
          <EditHome
            slots={editing}
            entries={byKey}
            onChange={setEditing}
            onDone={finishEditing}
            onReset={() => void resetLayout()}
          />
        ) : (
          <View className="flex-1">
            <ActionRow
              end={
                loaded ? (
                  <IconButton
                    icon={PencilIcon}
                    label={t("home.editHome")}
                    onPress={startEditing}
                  />
                ) : null
              }
            >
              <AddButton onPress={() => openTab("/(tabs)/hosts?action=new")}>
                {t("home.cards.pinnedCard.addHost")}
              </AddButton>
            </ActionRow>
            <ScrollView
              contentContainerStyle={{
                padding: SPACE[3],
                gap: SPACE[3],
                paddingBottom: bottom + SPACE[6],
              }}
              refreshControl={
                <RefreshControl refreshing={refreshing} onRefresh={refresh} />
              }
            >
              <ServerReachBanner />
              {loaded ? (
                <View ref={rowRef} onLayout={measureRow}>
                  {/* On a fold the first column ends at the crease. */}
                  <CardGrid
                    testID="home-columns"
                    columns={columnLayout.two ? 2 : 1}
                    first={row ? firstWidth : undefined}
                    columnGap={columnGap}
                  >
                    {visible.map(renderCard)}
                  </CardGrid>
                </View>
              ) : null}
            </ScrollView>
          </View>
        )}
      </HomeDataContext.Provider>
      <HostActionSheet
        host={sheetHost}
        status={sheetHost ? (statuses[sheetHost.id] ?? "unknown") : "unknown"}
        visible={sheetHost !== null}
        onClose={() => setSheetHost(null)}
        onEdit={edit}
        onClone={writes.clone}
        onDelete={writes.remove}
        onTogglePin={writes.togglePin}
      />
    </MainScreen>
  );
}

/** Reorder by dragging the grip, show or hide with the switch. */
function EditHome({
  slots,
  entries,
  onChange,
  onDone,
  onReset,
}: {
  slots: HomeSlot[];
  entries: Map<string, CardEntry>;
  onChange: (slots: HomeSlot[]) => void;
  onDone: () => void;
  onReset: () => void;
}) {
  const color = useThemeColor();
  const bottom = useBottomInset();
  const muted = color("fg-dim");

  const row = ({ item, drag, isActive }: RenderItemParams<HomeSlot>) => {
    const entry = entries.get(item.key);
    if (!entry) return null;
    const Icon = entry.def.icon;
    const toggle = (on: boolean) =>
      onChange(
        slots.map((s) => (s.key === item.key ? { ...s, hidden: !on } : s)),
      );
    return (
      <ScaleDecorator>
        <ListRow
          accessible={false}
          selected={isActive}
          leading={
            <Pressable
              onPressIn={drag}
              accessibilityLabel={t("home.dragToReorder", {
                title: entry.title,
              })}
              className="min-h-touch min-w-touch items-center justify-center"
            >
              <GrabberIcon color={muted} />
            </Pressable>
          }
          icon={<Icon size={16} color={muted} />}
          title={entry.title}
          meta={entry.instance ? entry.def.title : undefined}
          trailing={
            <Switch
              checked={!item.hidden}
              onChange={toggle}
              accessibilityLabel={t("home.show", { title: entry.title })}
            />
          }
        />
      </ScaleDecorator>
    );
  };

  return (
    <View className="flex-1">
      <ActionRow
        end={
          <Button variant="normal" onPress={onReset}>
            {t("home.resetToDefault")}
          </Button>
        }
      >
        <Button onPress={onDone}>{t("home.done")}</Button>
      </ActionRow>
      <Pane edge="bottom" className="px-3 py-2">
        <Text className="text-small text-fg-dim">
          {t("home.dragCardsToReorderThem")}
        </Text>
      </Pane>
      <View className="flex-1">
        <DragList
          data={slots.filter((s) => entries.has(s.key))}
          keyExtractor={(s) => s.key}
          renderItem={row}
          contentContainerStyle={{ paddingBottom: bottom + SPACE[6] }}
          onDragEnd={({ data: moved }) => {
            const hiddenAway = slots.filter((s) => !entries.has(s.key));
            onChange([...moved, ...hiddenAway]);
          }}
        />
      </View>
    </View>
  );
}
