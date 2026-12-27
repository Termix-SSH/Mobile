import { useEffect, useRef, useState } from "react";
import type { View } from "react-native";
import { SHOWCASE } from "@/showcase/enabled";
import { onShowcaseRequest } from "@/showcase/requests";
import { SPLIT_RATIO_KEY, useStoredNumber } from "./stored-number";
import { clampRatio, splitPartner } from "./split";

/** Two tabs side by side on large screens. Kept in memory only. */
export function useSplitView({
  sessionIds,
  activeSessionId,
  canSplit,
}: {
  sessionIds: string[];
  activeSessionId: string | null;
  canSplit: boolean;
}) {
  const [splitWith, setSplitWith] = useState<string | null>(null);
  // A saved ratio means the divider was dragged; with none it sits on a fold if there is one.
  const [savedRatio, setSavedRatio] = useStoredNumber(SPLIT_RATIO_KEY);
  const [dragRatio, setDragRatio] = useState<number | null>(null);
  const splitRatio = dragRatio ?? clampRatio(savedRatio ?? 0.5);
  const splitOnFoldWanted = dragRatio == null && savedRatio == null;
  useEffect(
    () => (SHOWCASE ? onShowcaseRequest("split", setSplitWith) : undefined),
    [],
  );
  const [stageWidth, setStageWidth] = useState(0);
  const stageRef = useRef<View>(null);
  const [stageX, setStageX] = useState<number | null>(null);
  const measureStage = () =>
    stageRef.current?.measureInWindow((x) =>
      setStageX((prev) => (prev === x ? prev : x)),
    );
  const partnerId = canSplit
    ? splitPartner(sessionIds, activeSessionId, splitWith)
    : null;
  const ratioBase = useRef(splitRatio);

  return {
    canSplit,
    partnerId,
    setSplitWith,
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
  };
}

export type SplitView = ReturnType<typeof useSplitView>;
