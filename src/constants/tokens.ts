/** Core's sizes, corners, spacing and type, for style props. */

import { TOKENS_BY_NAME } from "./theme-tokens";

const px = (name: string) => Number(TOKENS_BY_NAME.get(name)!.dark);

/** The only spacing steps there are. */
export const SPACE = {
  /** 4: icon to label. */
  1: px("space-1"),
  /** 8: between controls. */
  2: px("space-2"),
  /** 12: inside rows and cards. */
  3: px("space-3"),
  /** 16: inside panes and forms. */
  4: px("space-4"),
  /** 24: between sections. */
  6: px("space-6"),
} as const;

/**
 * Core's heights and widths. Rows and controls look this tall on the phone
 * too, but every pressable is at least SIZES.touch to the finger: through its
 * height, or hitSlopFor(height).
 */
export const SIZES = {
  tabBar: px("tab-bar"),
  toolRow: px("tool-row"),
  actionRow: px("action-row"),
  tableHead: px("table-head"),
  row: px("row"),
  control: px("control"),
  statusBar: px("status-bar"),
  sidebar: px("sidebar"),
  sideList: px("side-list"),
  list: px("list"),
  icon: px("icon"),
  touch: px("touch"),
  shortField: px("short-field"),
  compactList: px("compact-list"),
  previewIcon: px("preview-icon"),
  previewWidth: px("preview-width"),
  formLabel: px("form-label"),
  formWidth: px("form-width"),
  dialog: px("dialog"),
  menu: px("menu"),
} as const;

/**
 * Corners of the Dark and Light themes. A theme can change them, so prefer the
 * rounded-control, rounded-card, rounded-pane and rounded-pill classes.
 */
export const CORNERS = {
  control: px("radius-control"),
  card: px("radius-card"),
  pane: px("radius-pane"),
  pill: px("radius-pill"),
} as const;

export const LINE_WIDTH = px("line-width");

/** The accent mark under an open tab. */
export const MARK_WIDTH = 2 * LINE_WIDTH;

export const FONT_SIZES = {
  small: px("font-small"),
  normal: px("font-normal"),
  medium: px("font-medium"),
  large: px("font-large"),
  title: px("font-title"),
} as const;

export const LINE_HEIGHT = px("line-height");

export const FONT_WEIGHTS = {
  normal: String(px("weight-normal")) as "400",
  strong: String(px("weight-strong")) as "600",
} as const;

/** A shadow token, "x y blur spread #rrggbbaa", as React Native's boxShadow. */
export function boxShadow(token: string): string {
  const [x, y, blur, spread, color] = token.split(" ");
  return `${x}px ${y}px ${blur}px ${spread}px ${color}`;
}

/** Extra touch area around controls shorter than the touch token. */
export function hitSlopFor(height: number): number {
  return Math.max(0, Math.ceil((SIZES.touch - height) / 2));
}
