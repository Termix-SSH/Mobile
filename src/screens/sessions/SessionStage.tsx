import { View } from "react-native";
import type { TerminalSession } from "@/contexts/TerminalSessionsContext";
import { SessionAccountProvider } from "@/core/accounts/session";
import { sessionHandles } from "@/core/sessions/handles";
import { t } from "@/i18n";
import { BottomBarShown, SafeAreaPadded } from "@/ui/bottom-inset";
import type { WindowInfo } from "@/utils/window-class";
import { CompanionPane } from "./CompanionPane";
import { clampRatio, nearFold, paneStyle, splitEdges } from "./split";
import { SplitDivider } from "./SplitDivider";
import type { useCompanions } from "./useCompanions";
import type { SplitView } from "./useSplitView";

/**
 * The open tabs, side by side when split, with the panel beside a tab on
 * tablets.
 */
export function SessionStage({
  sessions,
  activeSessionId,
  activeSession,
  split,
  companions,
  win,
  onPartnerTouch,
  renderSession,
}: {
  sessions: TerminalSession[];
  activeSessionId: string | null;
  activeSession: TerminalSession | undefined;
  split: SplitView;
  companions: ReturnType<typeof useCompanions>;
  win: WindowInfo;
  onPartnerTouch: (sessionId: string) => void;
  renderSession: (session: TerminalSession) => React.ReactNode;
}) {
  const {
    partnerId,
    splitRatio,
    splitOnFoldWanted,
    setDragRatio,
    setSavedRatio,
    ratioBase,
    stageRef,
    stageWidth,
    setStageWidth,
    stageX,
    measureStage,
  } = split;
  const { companionFor, companionsOf, toggleCompanion } = companions;
  const fold = win.fold;

  // A crease across the stage holds the divider, so each tab keeps its own half.
  const stageFold =
    fold?.axis === "vertical" && stageX !== null
      ? { start: fold.start - stageX, end: fold.end - stageX }
      : null;
  const splitAt = splitEdges(
    stageWidth,
    splitRatio,
    stageFold,
    splitOnFoldWanted,
  );
  const onFold = splitAt.onFold;
  const ids = sessions.map((s) => s.id);
  // Each tab keeps its own wrapper, so starting or ending a split never remounts it.
  const tabs = (
    <View
      ref={stageRef}
      style={{ flex: 1 }}
      onLayout={(e) => {
        setStageWidth(e.nativeEvent.layout.width);
        measureStage();
      }}
    >
      {sessions.map((session) => {
        return (
          <View
            key={session.id}
            // A tab never gets moved to another parent when it shows or hides.
            collapsable={false}
            style={paneStyle(session.id, {
              ids,
              activeId: activeSessionId,
              partnerId,
              splitAt,
              stageWidth,
            })}
            onTouchStart={
              session.id === partnerId
                ? () => onPartnerTouch(session.id)
                : undefined
            }
          >
            <SessionAccountProvider accountId={session.accountId}>
              <SafeAreaPadded.Provider value>
                <BottomBarShown.Provider value>
                  {renderSession(session)}
                </BottomBarShown.Provider>
              </SafeAreaPadded.Provider>
            </SessionAccountProvider>
          </View>
        );
      })}
      {partnerId ? (
        <SplitDivider
          label={t("sessions.resizeSplitView")}
          crease={onFold}
          width={splitAt.end - splitAt.start}
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            left: splitAt.start,
          }}
          onStart={() => {
            ratioBase.current =
              (splitAt.start + splitAt.end) / 2 / (stageWidth || 1);
          }}
          onMove={(dx) => {
            if (stageWidth > 0) {
              setDragRatio(clampRatio(ratioBase.current + dx / stageWidth));
            }
          }}
          onEnd={(dx) => {
            setDragRatio(null);
            if (stageWidth <= 0) return;
            const next = clampRatio(ratioBase.current + dx / stageWidth);
            const foldNear =
              stageFold && nearFold(next * stageWidth, stageFold);
            setSavedRatio(foldNear ? null : next);
          }}
        />
      ) : null}
    </View>
  );
  const companionId =
    split.canSplit && activeSession && !partnerId
      ? companionFor[activeSession.id]
      : null;
  const def = companionId
    ? companionsOf(activeSession).find((c) => c.id === companionId)
    : null;
  const paneSide = def?.layout?.().side ?? "right";
  const pane =
    activeSession && def ? (
      <SessionAccountProvider
        key={`companion-${activeSession.id}`}
        accountId={activeSession.accountId}
      >
        <SafeAreaPadded.Provider value>
          <BottomBarShown.Provider value>
            <CompanionPane
              def={def}
              side={paneSide}
              screenWidth={win.width}
              props={{
                session: activeSession,
                getHandle: () => sessionHandles.get(activeSession.id),
                isVisible: true,
                layout: "side",
                close: () => toggleCompanion(activeSession, def.id),
              }}
            />
          </BottomBarShown.Provider>
        </SafeAreaPadded.Provider>
      </SessionAccountProvider>
    ) : null;
  // The tabs stay at this place in the tree, so a panel never remounts them.
  return (
    <View style={{ flex: 1, flexDirection: "row" }}>
      {paneSide === "left" ? pane : null}
      <View style={{ flex: 1 }}>{tabs}</View>
      {paneSide === "right" ? pane : null}
    </View>
  );
}
