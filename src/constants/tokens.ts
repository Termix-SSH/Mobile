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

// ---------------------------------------------------------------------------
// LEGACY sizes from the classic layout. Only for parts that still use them;
// don't use them in new code. The last step of the redesign deletes this.
// ---------------------------------------------------------------------------
export const SPACING = {
  /** Panel body padding (core p-2.5). */
  body: 10,
  /** Gap between stacked items (core gap-2). */
  gap: 8,
  /** Header and band padding (core px-3 py-2). */
  bandX: 12,
  bandY: 8,
} as const;

export const HEIGHTS = {
  /** Screen header and tab bar (core h-12.5). */
  header: 50,
  controlXs: 28,
  controlSm: 32,
  control: 36,
  /** Text fields (Input default size). */
  field: 40,
  controlLg: 44,
  /** Smallest comfortable touch target. */
  touch: SIZES.touch,
} as const;

export const TYPE = {
  label: 10,
  meta: 11,
  body: 12,
  rowTitle: 13,
  heading: 14,
  title: 17,
} as const;

export const ICON_SIZES = {
  sm: 14,
  md: 16,
  lg: 20,
} as const;
