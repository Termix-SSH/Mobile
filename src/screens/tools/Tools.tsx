import { useMemo, useState } from "react";
import { ScrollView } from "react-native";
import { useRouter } from "expo-router";
import { ChevronRightIcon, PinIcon, ToolsIcon } from "@/ui/icons";
import { useThemeColor } from "@/contexts/ThemeContext";
import { useTerminalSessions } from "@/contexts/TerminalSessionsContext";
import { useLiveList, useRepositories } from "@/core/data/hooks";
import {
  useQuickActions,
  useTools,
  type FeatureIcon,
  type ToolDef,
} from "@/core/features";
import { shellLayout } from "@/screens/shell/layout";
import { MainScreen } from "@/screens/shell/MainScreen";
import { togglePin, useSidebar } from "@/screens/shell/store";
import { EmptyState, ListGroup, ListRow, type MenuItem } from "@/ui";
import { useBottomInset } from "@/ui/bottom-inset";
import { useWindowInfo } from "@/utils/window-class";
import { HostPicker } from "./HostPicker";
import { t as tr } from "@/i18n";

function Row({
  icon: Icon,
  label,
  description,
  menu,
  onPress,
}: {
  icon: FeatureIcon;
  label: string;
  description?: string;
  menu?: MenuItem[];
  onPress: () => void;
}) {
  const color = useThemeColor();
  return (
    <ListRow
      title={label}
      icon={<Icon size={16} color={color("fg-dim")} />}
      meta={description}
      trailing={
        menu ? undefined : (
          <ChevronRightIcon size={16} color={color("fg-dim")} />
        )
      }
      menu={menu}
      onPress={onPress}
    />
  );
}

/** Files, snippets, Docker and the rest, as the features register them. */
export default function Tools() {
  const router = useRouter();
  const tools = useTools();
  const quick = useQuickActions();
  const repos = useRepositories();
  const hosts = useLiveList(repos.hosts, () => repos.hosts.list(), [repos]);
  const { navigateToSessions } = useTerminalSessions();
  const [picking, setPicking] = useState<ToolDef | null>(null);
  const bottom = useBottomInset();
  const prefs = useSidebar();
  // Only a screen with room for the sidebar can pin to it.
  const sidebar = shellLayout(useWindowInfo(), prefs.hidden).nav !== "bottom";

  const pinMenu = (tool: ToolDef): MenuItem[] | undefined => {
    if (!sidebar) return undefined;
    const pinned = prefs.pinned.includes(tool.id);
    return [
      {
        id: "pin",
        label: pinned ? tr("tools.unpinFromSidebar") : tr("tools.pinToSidebar"),
        icon: PinIcon,
        onPress: () => togglePin(tool.id),
      },
    ];
  };

  const onHost = tools.filter((t) => t.tabType);
  const screens = tools.filter((t) => !t.tabType && t.href);
  const pickable = useMemo(
    () =>
      picking ? hosts.data.filter((h) => picking.isAvailable?.(h) ?? true) : [],
    [picking, hosts.data],
  );

  const open = (tool: ToolDef) => {
    if (tool.tabType) setPicking(tool);
    else if (tool.href) router.push(tool.href as never);
  };

  const empty =
    onHost.length === 0 && screens.length === 0 && quick.actions.length === 0;

  return (
    <MainScreen>
      {empty ? (
        <EmptyState icon={ToolsIcon} title={tr("tools.noToolsHereYet")} />
      ) : (
        <ScrollView contentContainerStyle={{ paddingBottom: bottom }}>
          {onHost.length ? (
            <>
              <ListGroup>{tr("tools.onAHost")}</ListGroup>
              {onHost.map((tool) => (
                <Row
                  key={tool.id}
                  {...tool}
                  menu={pinMenu(tool)}
                  onPress={() => open(tool)}
                />
              ))}
            </>
          ) : null}
          {screens.length ? (
            <>
              <ListGroup>{tr("tools.saved")}</ListGroup>
              {screens.map((tool) => (
                <Row
                  key={tool.id}
                  {...tool}
                  menu={pinMenu(tool)}
                  onPress={() => open(tool)}
                />
              ))}
            </>
          ) : null}
          {quick.actions.length ? (
            <>
              <ListGroup>{tr("tools.fromYourServer")}</ListGroup>
              {quick.actions.map((action) => (
                <Row
                  key={action.id}
                  icon={action.icon}
                  label={action.label}
                  onPress={() => action.run(quick.ctx)}
                />
              ))}
            </>
          ) : null}
        </ScrollView>
      )}
      <HostPicker
        visible={picking !== null}
        title={picking?.label ?? ""}
        hosts={pickable}
        onClose={() => setPicking(null)}
        onPick={(host) => {
          const tool = picking;
          setPicking(null);
          if (tool?.tabType) void navigateToSessions(host, tool.tabType);
        }}
      />
    </MainScreen>
  );
}
