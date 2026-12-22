import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState, FlatList, View } from "react-native";
import { router, usePathname } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  useTerminalSessions,
  type TerminalSession,
} from "@/contexts/TerminalSessionsContext";
import { displayTitle } from "@/contexts/session-tabs";
import { useThemeColor } from "@/contexts/ThemeContext";
import { SIZES, SPACE } from "@/constants/tokens";
import { useActiveAccount } from "@/core/accounts";
import { useLiveList, useRepositories } from "@/core/data/hooks";
import { hostTone, useHostListPrefs } from "@/core/host-list-prefs";
import { features } from "@/core/features";
import { useSessionStatuses } from "@/core/sessions/status";
import { useHostStatuses } from "@/core/status";
import { HostActionSheet } from "@/screens/hosts/HostActionSheet";
import { useHostWrites } from "@/screens/hosts/useHostWrites";
import { NO_FOLDER } from "@/screens/hosts/navigation/hostTree";
import { useOpenHost } from "@/screens/hosts/useOpenHost";
import { palette } from "@/screens/palette/store";
import { HostPicker } from "@/screens/tools/HostPicker";
import type { SSHHost } from "@/types";
import {
  AddButton,
  BrandMark,
  ContextMenu,
  FakeSwitch,
  IconButton,
  NavRow,
  Pane,
  SearchOpener,
  SettingRow,
  Sheet,
  StatusDot,
  type MenuItem,
} from "@/ui";
import { useCornerPad } from "@/ui/corner-pad";
import {
  ChevronDownIcon,
  ChevronRightIcon,
  FileDirectoryFillIcon,
  GearIcon,
  PinIcon,
  ServerIcon,
  SidebarCollapseIcon,
  TerminalIcon,
  XIcon,
} from "@/ui/icons";
import { Touchable } from "@/ui/Touchable";
import { useWindowInfo } from "@/utils/window-class";
import { t } from "@/i18n";
import { AccountButton, Bell } from "./buttons";
import { belowCrease, SIDEBAR_WIDTH, shellLayout } from "./layout";
import { openTab } from "./navigate";
import { pinnedPages, usePages, type ShellPage } from "./pages";
import { sessionTone } from "./running";
import { closedHostKey, sidebarRows, type SidebarRow } from "./sidebar-rows";
import { toggleClosed, togglePin, updateSidebar, useSidebar } from "./store";
import { tabHref } from "./tabs";

const HOSTS = tabHref("hosts");

const IN_VIEW = { itemVisiblePercentThreshold: 90 };

type Row = { kind: "page"; key: string; page: ShellPage } | SidebarRow;

/**
 * The left side of the app on a tablet: search, pinned pages and every host
 * with its open sessions under it. The tree is the way to switch sessions.
 */
export const Sidebar = memo(function Sidebar() {
  const insets = useSafeAreaInsets();
  const win = useWindowInfo();
  const { statusColors } = useHostListPrefs();
  const { bookFold } = shellLayout(win);
  const { onLayout, pad } = useCornerPad();
  const color = useThemeColor();
  const pathname = usePathname();
  const prefs = useSidebar();
  const pages = usePages();
  const pinned = pinnedPages(pages, prefs.pinned);

  const account = useActiveAccount();
  const repos = useRepositories();
  const { data: hosts } = useLiveList(repos.hosts, () => repos.hosts.list(), [
    repos,
  ]);
  const { data: folders } = useLiveList(
    repos.hostFolders,
    () => repos.hostFolders.list(),
    [repos],
  );
  const hostStates = useHostStatuses(account.id, hosts, {
    active: AppState.currentState !== "background",
  });
  const {
    sessions,
    activeSessionId,
    setActiveSession,
    removeSession,
    navigateToSessions,
  } = useTerminalSessions();
  const sessionStates = useSessionStatuses();
  const openHost = useOpenHost();

  const [menuAt, setMenuAt] = useState<{ x: number; y: number } | null>(null);
  const [picking, setPicking] = useState<ShellPage | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [sheetHost, setSheetHost] = useState<SSHHost | null>(null);

  const openPage = useCallback((page: ShellPage) => {
    if (page.tab) openTab(page.tab);
    else if (page.tool?.tabType) setPicking(page);
    else if (page.path) router.navigate(page.path as never);
  }, []);

  const showSession = (session: TerminalSession) => {
    setActiveSession(session.id);
    openTab(tabHref("sessions"));
  };

  // A host with something open goes back to it, any other one connects.
  const tapHost = (host: SSHHost) => {
    const own = sessions.filter(
      (s) => s.accountId === account.id && s.host.id === host.id,
    );
    const last = own.find((s) => s.id === activeSessionId) ?? own.at(-1);
    if (last) return showSession(last);
    void openHost(host).then((opened) => !opened && setSheetHost(host));
  };

  const rows = useMemo(
    () =>
      sidebarRows({
        hosts,
        folderColors: Object.fromEntries(folders.map((f) => [f.name, f.color])),
        sessions,
        accountId: account.id,
        closed: prefs.closed,
      }),
    [hosts, folders, sessions, account.id, prefs.closed],
  );
  const onSessions = pathname === "/sessions";

  const renderRow = ({ item }: { item: Row }) => {
    if (item.kind === "page") {
      const { page } = item;
      const Icon = page.icon;
      const here =
        pathname === page.path &&
        // With a session in front, its own row in the tree is the marked one.
        !(page.id === "sessions" && activeSessionId);
      return (
        <NavRow
          label={page.label}
          icon={
            <Icon
              size={SIZES.icon}
              color={color(here ? "selected-fg" : "fg-dim")}
            />
          }
          selected={here}
          onPress={() => openPage(page)}
        />
      );
    }
    if (item.kind === "folder") {
      const { node, open, hosts: count } = item;
      const Arrow = open ? ChevronDownIcon : ChevronRightIcon;
      return (
        <NavRow
          group
          depth={item.depth}
          label={
            node.name === NO_FOLDER ? t("shell.sidebar.noFolder") : node.name
          }
          note={`(${count})`}
          accessibilityState={{ expanded: open }}
          icon={
            node.color ? (
              <FileDirectoryFillIcon color={node.color} />
            ) : (
              <Arrow color={color("fg-dim")} />
            )
          }
          onPress={() => toggleClosed(node.path)}
        />
      );
    }
    if (item.kind === "host") {
      const { host, subHosts, open } = item;
      const state = hostStates[host.id] ?? "unknown";
      return (
        <NavRow
          depth={item.depth}
          label={host.name || host.ip}
          accessibilityLabel={`${host.name || host.ip}, ${t(`shell.sidebar.${state}`)}`}
          dimmed={state === "offline"}
          icon={<StatusDot tone={hostTone(state, statusColors)} />}
          onPress={() => tapHost(host)}
          onMenu={() => setSheetHost(host)}
          trailing={
            subHosts > 0 ? (
              <IconButton
                small
                icon={open ? ChevronDownIcon : ChevronRightIcon}
                label={t(
                  open ? "shell.sidebar.hideUnder" : "shell.sidebar.showUnder",
                  {
                    host: host.name || host.ip,
                  },
                )}
                onPress={() => toggleClosed(closedHostKey(host.id))}
              />
            ) : null
          }
        />
      );
    }
    const { session, loose } = item;
    const here = onSessions && session.id === activeSessionId;
    const tab = features.sessionTab(session.type);
    const Icon = tab?.icon ?? TerminalIcon;
    const tone = sessionTone(sessionStates[session.id]?.state);
    const title = displayTitle(session);
    return (
      <NavRow
        depth={item.depth}
        label={title}
        note={
          loose && title !== session.host.name ? session.host.name : undefined
        }
        selected={here}
        icon={
          <Icon
            size={SIZES.icon}
            color={color(
              here ? "selected-fg" : tone === "off" ? "fg-dim" : tone,
            )}
          />
        }
        onPress={() => showSession(session)}
        trailing={
          <IconButton
            small
            icon={XIcon}
            className="mr-1"
            label={t("shell.sidebar.close", { title })}
            onPress={() => removeSession(session.id)}
          />
        }
      />
    );
  };

  const hostsPage: ShellPage = {
    id: "hosts",
    label: t("shell.sidebar.allHosts"),
    icon: ServerIcon,
    path: "/hosts",
    tab: HOSTS,
  };
  const list: Row[] = [
    ...[hostsPage, ...pinned].map((page) => ({
      kind: "page" as const,
      key: `p:${page.id}`,
      page,
    })),
    ...rows,
  ];

  // Another tab came to the front somewhere else: bring its row into view.
  const tree = useRef<FlatList<Row>>(null);
  const inView = useRef(new Set<string>());
  const keys = useRef<string[]>([]);
  useEffect(() => {
    keys.current = list.map((row) => row.key);
  });
  useEffect(() => {
    if (!onSessions || !activeSessionId) return;
    const key = `s:${activeSessionId}`;
    const index = keys.current.indexOf(key);
    if (index < 0 || inView.current.has(key)) return;
    tree.current?.scrollToIndex({ index, viewPosition: 0.5, animated: false });
  }, [activeSessionId, onSessions]);
  const [onViewable] = useState(
    () =>
      ({ viewableItems }: { viewableItems: { key: string }[] }) => {
        inView.current = new Set(viewableItems.map((item) => item.key));
      },
  );

  const menu: MenuItem[] = [
    ...pages
      .filter((page) => !prefs.pinned.includes(page.id))
      .map((page) => ({
        id: page.id,
        label: page.label,
        onPress: () => openPage(page),
      })),
    {
      id: "pin",
      label: t("shell.sidebar.pinnedPages"),
      icon: PinIcon,
      separated: true,
      onPress: () => setChoosing(true),
    },
  ];

  // The Hosts screen owns the editor.
  const edit = (host: SSHHost) => {
    setSheetHost(null);
    openTab(`${HOSTS}?action=edit&id=${host.id}`);
  };
  const writes = useHostWrites(repos);
  const tool = picking?.tool;

  return (
    <Pane
      testID="shell-sidebar"
      tone="frame"
      edge="right"
      style={{
        // Bent like a book it ends at the crease, so nothing lies on the bend.
        width: bookFold ? bookFold.end : SIDEBAR_WIDTH + insets.left,
        paddingRight: bookFold ? bookFold.end - bookFold.start : 0,
        paddingTop: insets.top,
        paddingLeft: insets.left,
        paddingBottom: belowCrease(win),
      }}
    >
      <View
        onLayout={onLayout}
        className="flex-row items-center gap-2"
        style={{
          minHeight: SIZES.touch + SPACE[1],
          paddingLeft: SPACE[2] + pad.left,
        }}
      >
        <Touchable
          accessibilityRole="button"
          accessibilityLabel={t("shell.sidebar.pages")}
          hitSlop={SPACE[2]}
          onPress={(e) =>
            setMenuAt({ x: e.nativeEvent.pageX, y: e.nativeEvent.pageY })
          }
        >
          <BrandMark />
        </Touchable>
        <SearchOpener label={t("shell.search")} onPress={palette.open} />
        <AddButton iconOnly onPress={() => openTab(`${HOSTS}?action=new`)}>
          {t("shell.sidebar.addHost")}
        </AddButton>
      </View>
      <FlatList
        ref={tree}
        data={list}
        onViewableItemsChanged={onViewable}
        viewabilityConfig={IN_VIEW}
        onScrollToIndexFailed={({ index, averageItemLength }) =>
          tree.current?.scrollToOffset({
            offset: index * averageItemLength,
            animated: false,
          })
        }
        keyExtractor={(row) => row.key}
        renderItem={renderRow}
        style={{ flex: 1 }}
        initialNumToRender={30}
        keyboardShouldPersistTaps="handled"
      />
      <Pane tone="frame" edge="top" className="flex-row items-center px-1">
        <View className="min-w-0 flex-1 flex-row">
          <AccountButton className="shrink" />
        </View>
        <Bell />
        <IconButton
          icon={GearIcon}
          label={t("shell.bottomBar.settings")}
          onPress={() => openTab(tabHref("settings"))}
        />
        <IconButton
          icon={SidebarCollapseIcon}
          label={t("shell.sidebar.hide")}
          onPress={() => updateSidebar({ hidden: true })}
        />
      </Pane>

      {menuAt ? (
        <ContextMenu at={menuAt} items={menu} onClose={() => setMenuAt(null)} />
      ) : null}
      <Sheet
        visible={choosing}
        onClose={() => setChoosing(false)}
        title={t("shell.sidebar.pinnedPages")}
        scroll
      >
        <View className="px-3">
          {pages.map((page) => (
            <SettingRow key={page.id} label={page.label}>
              <FakeSwitch
                checked={prefs.pinned.includes(page.id)}
                accessibilityLabel={page.label}
                onChange={() => togglePin(page.id)}
              />
            </SettingRow>
          ))}
        </View>
      </Sheet>
      <HostPicker
        visible={picking !== null}
        title={picking?.label ?? ""}
        hosts={
          tool ? hosts.filter((host) => tool.isAvailable?.(host) ?? true) : []
        }
        onClose={() => setPicking(null)}
        onPick={(host) => {
          setPicking(null);
          if (tool?.tabType) void navigateToSessions(host, tool.tabType);
        }}
      />
      <HostActionSheet
        host={sheetHost}
        status={sheetHost ? (hostStates[sheetHost.id] ?? "unknown") : "unknown"}
        visible={sheetHost !== null}
        onClose={() => setSheetHost(null)}
        onEdit={edit}
        onClone={writes.clone}
        onDelete={writes.remove}
        onTogglePin={writes.togglePin}
      />
    </Pane>
  );
});
