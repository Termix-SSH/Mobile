import { StyleSheet } from "react-native";
import { LINE_WIDTH } from "@/constants/tokens";
import { windowInfo } from "@/utils/window-class";

const MIN_RATIO = 0.3;
const MAX_RATIO = 0.7;

export function canSplit(width: number, height: number): boolean {
  return windowInfo(width, height).canSplit;
}

/** The tab shown beside the active one, or null when it is gone or the same. */
export function splitPartner(
  ids: string[],
  activeId: string | null,
  splitWith: string | null,
): string | null {
  if (!splitWith || !activeId || splitWith === activeId) return null;
  return ids.includes(splitWith) && ids.includes(activeId) ? splitWith : null;
}

/** Split partner after a tab becomes active: tapping the partner swaps the two. */
export function partnerAfterActivate(
  activeId: string | null,
  splitWith: string | null,
  nextId: string,
): string | null {
  if (!splitWith) return null;
  if (nextId === splitWith) return activeId;
  return splitWith;
}

export function clampRatio(ratio: number): number {
  return Math.min(MAX_RATIO, Math.max(MIN_RATIO, ratio));
}

/** Narrowest tab worth putting on one side of a fold. */
export const SPLIT_MIN_PANE = 240;

/** A divider let go this close to a fold goes back onto it. */
export const FOLD_SNAP = 32;

/** Whether a window position is close enough to the fold to snap onto it. */
export function nearFold(
  x: number,
  fold: { start: number; end: number } | null | undefined,
): boolean {
  if (!fold) return false;
  return Math.abs(x - (fold.start + fold.end) / 2) <= FOLD_SNAP;
}

/**
 * Where the left tab ends and the right one starts. A fold across the stage
 * (in stage coordinates) holds the divider until it is dragged off, so no tab
 * sits on the crease by default.
 */
export function splitEdges(
  stageWidth: number,
  ratio: number,
  fold: { start: number; end: number } | null,
  onFoldWanted = true,
): { start: number; end: number; onFold: boolean } {
  if (
    onFoldWanted &&
    fold &&
    fold.start >= SPLIT_MIN_PANE &&
    stageWidth - fold.end >= SPLIT_MIN_PANE
  ) {
    return { start: fold.start, end: fold.end, onFold: true };
  }
  const left = Math.round(stageWidth * ratio);
  return { start: left, end: left + LINE_WIDTH, onFold: false };
}

// Far enough right that a hidden tab is never on screen, whatever the window size.
export const OFFSCREEN = 100000;

/**
 * Where a tab's wrapper goes: the whole stage, one side of a split, or off
 * screen. Hidden tabs only move there. A zIndex change re-inserts the native
 * views, and pointerEvents none on the tab that has the keyboard makes iOS
 * drop it.
 */
export function paneStyle(
  id: string,
  {
    ids,
    activeId,
    partnerId,
    splitAt,
    stageWidth,
  }: {
    ids: string[];
    activeId: string | null;
    partnerId: string | null;
    splitAt: { start: number; end: number };
    stageWidth: number;
  },
) {
  const shown = id === activeId || id === partnerId;
  if (!partnerId || !shown) {
    return [
      StyleSheet.absoluteFill,
      { transform: [{ translateX: shown ? 0 : OFFSCREEN }] },
    ];
  }
  const order = ids.indexOf(id);
  const other = ids.indexOf((id === partnerId ? activeId : partnerId) ?? "");
  const left = order < other;
  return [
    {
      position: "absolute" as const,
      top: 0,
      bottom: 0,
      left: left ? 0 : splitAt.end,
      width: left ? splitAt.start : stageWidth - splitAt.end,
    },
  ];
}
