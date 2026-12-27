import { useRef, useState } from "react";
import { ScrollView, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { usePathname } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SIZES, SPACE } from "@/constants/tokens";
import {
  useTerminalSessions,
  type TerminalSession,
} from "@/contexts/TerminalSessionsContext";
import { useSessionStatuses } from "@/core/sessions/status";
import { transferPercent } from "@/core/transfers";
import {
  ContextMenu,
  IconButton,
  NavRow,
  Pane,
  Popover,
  ProgressBar,
  StatusDot,
  StatusItem,
  type PopoverAnchor,
} from "@/ui";
import { XIcon } from "@/ui/icons";
import { t } from "@/i18n";
import {
  sessionTone,
  stateText,
  transferNote,
  useDelay,
  type Running,
  type RunningItem,
} from "./running";

/** Slower than this shows in yellow, like in the web app. */
const SLOW_MS = 250;
const LIST_ROWS = 6;

type Group = "connections" | "tunnels" | "transfers";
const STOP: Record<Group, string> = {
  connections: "shell.status.disconnect",
  tunnels: "shell.status.stopTunnel",
  transfers: "shell.status.stopTransfers",
};

/** The host of the session on screen: how it is doing and how far away. */
function FrontHost({ session }: { session: TerminalSession }) {
  const { removeSession } = useTerminalSessions();
  const state = useSessionStatuses()[session.id]?.state;
  const delay = useDelay(state === "connected" ? session.id : null);
  const [menuAt, setMenuAt] = useState<{ x: number; y: number } | null>(null);
  const name = session.host.name || session.host.ip;
  const text = !state
    ? null
    : delay === null
      ? stateText(state)
      : t("shell.status.connectedDelay", { ms: Math.round(delay) });
  const slow = delay !== null && delay > SLOW_MS;
  return (
    <>
      <StatusItem
        label={text ? `${name} | ${text}` : name}
        onPress={(e) =>
          setMenuAt({ x: e.nativeEvent.pageX, y: e.nativeEvent.pageY })
        }
      >
        <StatusDot tone={slow ? "warn" : sessionTone(state)} />
      </StatusItem>
      {menuAt ? (
        <ContextMenu
          at={menuAt}
          onClose={() => setMenuAt(null)}
          items={[
            {
              id: "copy",
              label: t("shell.status.copyAddress"),
              onPress: () => void Clipboard.setStringAsync(session.host.ip),
            },
            {
              id: "disconnect",
              label: t("shell.status.disconnectHost"),
              destructive: true,
              onPress: () => removeSession(session.id),
            },
          ]}
        />
      ) : null}
    </>
  );
}

/** Tap a row to go there, the x stops it. */
function RunningList({
  group,
  items,
  onClose,
}: {
  group: Group;
  items: RunningItem[];
  onClose: () => void;
}) {
  return (
    <ScrollView
      testID="running-list"
      // A scroll view grows on its own, and the popover is a row.
      style={{
        flexGrow: 0,
        width: SIZES.sidebar,
        maxHeight: SIZES.touch * LIST_ROWS,
      }}
    >
      {items.map((item) => (
        <NavRow
          key={item.id}
          label={item.label}
          note={item.note}
          onPress={() => {
            onClose();
            item.open();
          }}
          trailing={
            <IconButton
              small
              className="mr-2"
              icon={XIcon}
              label={t(STOP[group], { name: item.label })}
              onPress={() => {
                if (items.length === 1) onClose();
                item.stop();
              }}
            />
          }
        />
      ))}
    </ScrollView>
  );
}

/**
 * The line along the bottom of a tablet: the host in front at the left, and
 * what keeps running at the right. The shell leaves it out when nothing runs.
 */
export function StatusBar({ running }: { running: Running }) {
  const insets = useSafeAreaInsets();
  const { sessions, activeSessionId } = useTerminalSessions();
  const onSessions = usePathname() === "/sessions";
  const front = onSessions
    ? sessions.find((s) => s.id === activeSessionId)
    : undefined;
  const [shown, setShown] = useState<{
    group: Group;
    anchor: PopoverAnchor;
  } | null>(null);
  const bar = useRef<View>(null);

  const open = (group: Group, x: number) =>
    bar.current?.measureInWindow((_x, y) =>
      setShown({ group, anchor: { x, y, width: 0 } }),
    );
  const { connections, tunnels, sum } = running;
  const percent = sum ? transferPercent(sum) : null;
  const items = shown ? running[shown.group] : [];

  return (
    <Pane
      testID="shell-status-bar"
      tone="frame"
      edge="top"
      className="flex-row items-center"
      style={{
        height: SIZES.statusBar + insets.bottom,
        paddingBottom: insets.bottom,
        paddingLeft: SPACE[1] + insets.left,
        paddingRight: SPACE[1] + insets.right,
      }}
    >
      <View
        ref={bar}
        collapsable={false}
        className="h-full min-w-0 flex-1 flex-row"
      >
        {front ? <FrontHost key={front.id} session={front} /> : null}
      </View>
      {sum ? (
        <StatusItem
          label={transferNote(sum, percent)}
          onPress={(e) => open("transfers", e.nativeEvent.pageX)}
        >
          {sum.active ? (
            <View className="w-6">
              <ProgressBar
                percent={percent}
                label={transferNote(sum, percent)}
              />
            </View>
          ) : (
            <StatusDot tone="error" />
          )}
        </StatusItem>
      ) : null}
      {tunnels.length ? (
        <StatusItem
          label={t("shell.status.tunnels", { count: tunnels.length })}
          onPress={(e) => open("tunnels", e.nativeEvent.pageX)}
        />
      ) : null}
      {connections.length ? (
        <StatusItem
          label={t("shell.status.connections", { count: connections.length })}
          onPress={(e) => open("connections", e.nativeEvent.pageX)}
        />
      ) : null}
      <Popover
        anchor={shown && items.length ? shown.anchor : null}
        height={Math.min(items.length, LIST_ROWS) * SIZES.touch}
        onClose={() => setShown(null)}
      >
        {shown ? (
          <RunningList
            group={shown.group}
            items={items}
            onClose={() => setShown(null)}
          />
        ) : null}
      </Popover>
    </Pane>
  );
}
