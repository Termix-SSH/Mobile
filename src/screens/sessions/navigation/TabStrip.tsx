import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Animated } from "react-native";
import {
  Gesture,
  GestureDetector,
  ScrollView,
} from "react-native-gesture-handler";
import { TerminalIcon, type IconComponent } from "@/ui/icons";
import type {
  SessionType,
  TerminalSession,
} from "@/contexts/TerminalSessionsContext";
import { displayTitle } from "@/contexts/session-tabs";
import { features } from "@/core/features";
import { useSessionStatuses } from "@/core/sessions/status";
import { SPACE } from "@/constants/tokens";
import { ToolTab } from "@/ui";
import { statusLabel, TabStatusMark } from "./TabStatusMark";
import { t } from "@/i18n";

const HOLD_MS = 250;
/** How long after the last layout change the strip counts as settled. */
const SETTLE_MS = 250;

type Box = { x: number; width: number };

function getSessionIcon(type: SessionType) {
  return (features.sessionTab(type)?.icon ?? TerminalIcon) as IconComponent;
}

/** Where a dropped tab goes: the slot its center landed in. */
export function dropIndex(
  ids: string[],
  boxes: Record<string, Box>,
  id: string,
  dx: number,
): number {
  const box = boxes[id];
  if (!box) return ids.indexOf(id);
  const center = box.x + box.width / 2 + dx;
  return ids.filter((other) => {
    if (other === id) return false;
    const b = boxes[other];
    return b ? b.x + b.width / 2 < center : false;
  }).length;
}

/** The open tabs, sized to their titles. Hold one to drag it to a new place. */
export function TabStrip({
  sessions,
  activeSessionId,
  compact,
  onTabPress,
  onTabClose,
  onTabMenu,
  onTabMove,
}: {
  sessions: TerminalSession[];
  activeSessionId: string | null;
  /** Smaller tabs, like a phone held sideways. */
  compact: boolean;
  onTabPress: (id: string) => void;
  onTabClose: (id: string) => void;
  onTabMenu?: (id: string) => void;
  onTabMove?: (id: string, toIndex: number) => void;
}) {
  const statuses = useSessionStatuses();
  const scroll = useRef<ScrollView>(null);
  const boxes = useRef<Record<string, Box>>({});
  const [dragging, setDragging] = useState<string | null>(null);
  const [laidOut, setLaidOut] = useState(0);
  const ids = sessions.map((s) => s.id);

  // Keep the open tab in view when it changes or tabs come and go.
  const idsKey = ids.join("|");
  // Android runs a scroll before the new tabs are really there and stops at the
  // old end, so it goes once more when the strip has settled.
  const settle = useRef<ReturnType<typeof setTimeout>>(undefined);
  const showActive = useCallback(() => {
    const go = () => {
      const box = activeSessionId ? boxes.current[activeSessionId] : null;
      if (!box) return;
      scroll.current?.scrollTo({
        x: Math.max(0, box.x - SPACE[6]),
        animated: false,
      });
    };
    go();
    clearTimeout(settle.current);
    settle.current = setTimeout(go, SETTLE_MS);
  }, [activeSessionId]);
  useEffect(showActive, [showActive, idsKey, laidOut]);
  useEffect(() => () => clearTimeout(settle.current), []);

  return (
    <ScrollView
      ref={scroll}
      horizontal
      onContentSizeChange={showActive}
      onLayout={showActive}
      scrollEnabled={!dragging}
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="always"
      contentContainerStyle={{ alignItems: "center", gap: SPACE[1] }}
    >
      {sessions.map((session) => (
        <Tab
          key={session.id}
          session={session}
          active={session.id === activeSessionId}
          compact={compact}
          status={statuses[session.id]?.state}
          lifted={dragging === session.id}
          onLayout={(box) => {
            const old = boxes.current[session.id];
            boxes.current[session.id] = box;
            if (!old || old.x !== box.x || old.width !== box.width) {
              setLaidOut((n) => n + 1);
            }
          }}
          onPress={() =>
            session.id === activeSessionId && onTabMenu
              ? onTabMenu(session.id)
              : onTabPress(session.id)
          }
          onClose={() => onTabClose(session.id)}
          onMenu={() => onTabMenu?.(session.id)}
          onDragStart={() => setDragging(session.id)}
          onDrop={(dx) => {
            setDragging(null);
            const to = dropIndex(ids, boxes.current, session.id, dx);
            if (to !== ids.indexOf(session.id)) onTabMove?.(session.id, to);
          }}
        />
      ))}
    </ScrollView>
  );
}

function Tab({
  session,
  active,
  compact,
  status,
  lifted,
  onLayout,
  onPress,
  onClose,
  onMenu,
  onDragStart,
  onDrop,
}: {
  session: TerminalSession;
  active: boolean;
  compact: boolean;
  status: Parameters<typeof statusLabel>[0];
  lifted: boolean;
  onLayout: (box: Box) => void;
  onPress: () => void;
  onClose: () => void;
  onMenu: () => void;
  onDragStart: () => void;
  onDrop: (dx: number) => void;
}) {
  const shift = useRef(new Animated.Value(0)).current;
  // A drag ends with a release; that release must not also count as a tap.
  const justDropped = useRef(false);
  const handlers = useRef({ onDragStart, onDrop });
  handlers.current = { onDragStart, onDrop };

  const pan = useMemo(
    () =>
      Gesture.Pan()
        .activateAfterLongPress(HOLD_MS)
        .runOnJS(true)
        .onStart(() => {
          justDropped.current = true;
          handlers.current.onDragStart();
        })
        .onUpdate((e) => shift.setValue(e.translationX))
        .onEnd((e) => {
          shift.setValue(0);
          handlers.current.onDrop(e.translationX);
          setTimeout(() => {
            justDropped.current = false;
          }, 100);
        }),
    [shift],
  );

  const title = displayTitle(session);
  const statusText = statusLabel(status);

  return (
    <GestureDetector gesture={pan}>
      <Animated.View
        onLayout={(e) =>
          onLayout({
            x: e.nativeEvent.layout.x,
            width: e.nativeEvent.layout.width,
          })
        }
        style={{
          transform: [{ translateX: shift }],
          zIndex: lifted ? 1 : 0,
        }}
      >
        <ToolTab
          label={title}
          icon={getSessionIcon(session.type)}
          active={active || lifted}
          compact={compact}
          mark={<TabStatusMark state={status} />}
          spoken={statusText ? `${title}, ${statusText}` : title}
          hint={
            active
              ? t("sessions.navigation.tabStrip.tapForTabOptionsHold")
              : t("sessions.navigation.tabStrip.holdToMove")
          }
          onPress={() => {
            if (!justDropped.current) onPress();
          }}
          onMenu={onMenu}
          onClose={onClose}
          closeLabel={t("sessions.navigation.tabStrip.close", { title })}
        />
      </Animated.View>
    </GestureDetector>
  );
}
