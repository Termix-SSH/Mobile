import { SIZES, SPACE } from "@/constants/tokens";
import type { WindowInfo } from "@/utils/window-class";

/** The sidebar with the host tree, like the web app's. */
export const SIDEBAR_WIDTH = SIZES.sidebar;
/** The rail of tabs, on a phone held sideways or with the sidebar hidden. */
export const RAIL_WIDTH = SIZES.touch + SPACE[6];

/** The bottom bar without the safe area under it, lower on a sideways phone. */
export function bottomBarHeight(win: { width: number; height: number }) {
  return win.width > win.height ? SIZES.touch : SIZES.touch + SPACE[2];
}

/** Window under the crease of a screen bent like a laptop, where keys go. */
export function belowCrease(win: WindowInfo): number {
  return win.fold && shellLayout(win).laptop ? win.height - win.fold.start : 0;
}

/** Narrowest sidebar that still reads well. */
const SIDEBAR_MIN_WIDTH = 220;
/** Narrowest terminal worth putting beside the sidebar. */
const SESSION_MIN_WIDTH = 300;
/** Each half of a phone folded like a laptop must be at least this tall. */
const LAPTOP_MIN_HALF = 220;

/** Where navigation goes: tabs at the bottom, a rail, or the full sidebar. */
export function shellLayout(
  win: Pick<
    WindowInfo,
    "windowClass" | "canSplit" | "width" | "height" | "fold"
  > &
    Partial<Pick<WindowInfo, "verticalBar">>,
  sidebarHidden = false,
) {
  // iPhone Duo keeps a column down one side for the status bar and app bars,
  // so the tabs go there, at any width, instead of along the bottom.
  const barSide = win.verticalBar ?? null;
  // A phone held sideways is wide but too short for a host tree.
  const nav =
    win.canSplit && !sidebarHidden
      ? ("sidebar" as const)
      : barSide || win.windowClass !== "compact"
        ? ("rail" as const)
        : ("bottom" as const);
  const railInBar = nav === "rail" && barSide !== null;
  const { canSplit } = win;
  const fold = win.fold;
  // Half open like a book, the sidebar fills the left half and the crease, so
  // no screen runs across the bend. Flat, it has its normal width.
  const bookFold =
    nav === "sidebar" &&
    fold?.axis === "vertical" &&
    fold.active &&
    fold.start >= SIDEBAR_MIN_WIDTH &&
    win.width - fold.end >= SESSION_MIN_WIDTH;
  // Bent with the crease across: terminal on the top half, keys on the bottom.
  const laptop =
    fold?.axis === "horizontal" &&
    fold.active &&
    fold.start >= LAPTOP_MIN_HALF &&
    win.height - fold.end >= LAPTOP_MIN_HALF;
  return {
    nav,
    /**
     * Phones have their tabs only on the tab screens. A tablet, and a Duo with
     * its bar column, keep them beside pages stacked over the tabs too.
     */
    onEveryPage: canSplit || railInBar,
    /** Which side the rail or the sidebar is on. The sidebar is always left. */
    railSide: railInBar ? barSide! : ("left" as const),
    /** The rail sits inside the system's bar column, as wide as its safe area. */
    railInBar,
    /** What the rail or sidebar takes on top of that side's safe area. */
    navWidth:
      nav === "sidebar"
        ? SIDEBAR_WIDTH
        : nav === "rail" && !railInBar
          ? RAIL_WIDTH
          : 0,
    /** The crease the sidebar ends at while the screen is bent like a book. */
    bookFold: bookFold && fold ? { start: fold.start, end: fold.end } : null,
    /** Room for the sidebar, also while it is hidden. */
    fitsSidebar: win.canSplit,
    // Phones give open sessions the whole window, sideways too. The tabs stay
    // in a bar column though, since that space is the system's either way.
    fullScreenSessions: !win.canSplit,
    tabsInSessions: win.canSplit || barSide !== null,
    laptop,
  };
}
