/**
 * What gets captured (sources) and what gets made from it (outputs). The UI
 * is the same on both platforms and the frames are generic, so one capture
 * feeds both stores. Android emulators are fast, so they make the phone and
 * tablet shots; iOS simulators only make the iPhone Duo shots and the App
 * Store preview videos.
 */
export type Platform = "ios" | "android";

/** Every shot uses the default dark theme and accent. */
export const THEME = "dark";
export const ACCENT = "#3574f0";

export interface Size {
  width: number;
  height: number;
}

export interface Source {
  /** Folder name under out/raw. */
  id: string;
  platform: Platform;
  label: string;
  /**
   * iOS: picks the newest simulator device type whose name matches.
   * Android: the AVD name the workflow creates.
   */
  match: RegExp | string;
  /** Shows the split view shot. */
  wide: boolean;
  stills: boolean;
  video: boolean;
  /** Takes the preview shots (PREVIEW). */
  preview?: boolean;
  /** Unfold it flat before capturing (the simulator boots folded). */
  foldable?: boolean;
}

export const SOURCES: Source[] = [
  {
    id: "android-phone",
    platform: "android",
    label: "Android phone",
    match: "termix_phone",
    wide: false,
    stills: true,
    video: false,
    preview: true,
  },
  {
    id: "android-tablet",
    platform: "android",
    label: "Android tablet",
    match: "termix_tablet",
    wide: true,
    stills: true,
    video: false,
    preview: true,
  },
  {
    id: "iphone-duo",
    platform: "ios",
    label: "iPhone Duo",
    match: /Duo/,
    wide: true,
    stills: true,
    video: false,
    preview: true,
    foldable: true,
  },
  {
    id: "iphone",
    platform: "ios",
    label: "iPhone",
    match: /^iPhone \d+ Pro Max$/,
    wide: false,
    stills: false,
    video: true,
    preview: true,
  },
  {
    id: "ipad",
    platform: "ios",
    label: "iPad",
    match: /^iPad Pro 13-inch/,
    wide: true,
    stills: false,
    video: true,
    preview: true,
  },
];

export function sourcesFor(platform: Platform | "both", only?: string[]) {
  return SOURCES.filter(
    (s) =>
      (platform === "both" || s.platform === platform) &&
      (!only?.length || only.includes(s.id)),
  );
}

/** One set of store images, written to out/final/<store>/<id>. */
export interface Output {
  id: string;
  store: Platform;
  label: string;
  /** Source whose stills the slides show. */
  stills: string;
  /** Slide size. Null keeps the size the source captured at. */
  size: Size | null;
  /** Source whose recording becomes the App Preview. */
  preview?: { from: string; size: Size };
  /** F-Droid folder under fastlane/metadata/android/en-US/images. */
  fdroid?: "phoneScreenshots" | "sevenInchScreenshots" | "tenInchScreenshots";
}

export const OUTPUTS: Output[] = [
  {
    id: "iphone",
    store: "ios",
    label: 'iPhone 6.9"',
    stills: "android-phone",
    size: { width: 1320, height: 2868 },
    preview: { from: "iphone", size: { width: 886, height: 1920 } },
  },
  {
    // Product page tests ask for this size and won't scale down the 6.9" set.
    id: "iphone-medium",
    store: "ios",
    label: 'iPhone 6.3"',
    stills: "android-phone",
    size: { width: 1206, height: 2622 },
  },
  {
    id: "ipad",
    store: "ios",
    label: 'iPad 13"',
    stills: "android-tablet",
    size: { width: 2752, height: 2064 },
    // Landscape like the stills, or the App Store turns the stills sideways.
    preview: { from: "ipad", size: { width: 1600, height: 1200 } },
  },
  {
    id: "iphone-duo",
    store: "ios",
    label: "iPhone Duo",
    stills: "iphone-duo",
    size: { width: 2853, height: 2007 },
  },
  {
    id: "phone",
    store: "android",
    label: "Play phone",
    stills: "android-phone",
    size: { width: 1080, height: 1920 },
    fdroid: "phoneScreenshots",
  },
  // Play wants 16:9 tablet shots.
  {
    id: "tablet-7",
    store: "android",
    label: 'Play 7" tablet',
    stills: "android-tablet",
    size: { width: 1920, height: 1080 },
    fdroid: "sevenInchScreenshots",
  },
  {
    id: "tablet-10",
    store: "android",
    label: 'Play 10" tablet',
    stills: "android-tablet",
    size: { width: 2560, height: 1440 },
    fdroid: "tenInchScreenshots",
  },
];

export function outputsFor(store: Platform | "both", only?: string[]) {
  return OUTPUTS.filter(
    (o) =>
      (store === "both" || o.store === store) &&
      (!only?.length || only.includes(o.id)),
  );
}

/** One capture: a scenario in a theme. */
export interface Capture {
  /** File name under out/raw/<source>. */
  id: string;
  scenario: string;
  theme?: string;
  /** Hex with no #. Empty or left out is the theme's own. */
  accent?: string;
  wideOnly?: boolean;
}

/** Themes shown together on the one themes slide, top to bottom. */
export const THEME_SHOTS = ["light", "dracula", "solarized"];

export const CAPTURES: Capture[] = [
  { id: "hosts", scenario: "hosts" },
  { id: "terminal", scenario: "terminal" },
  { id: "split", scenario: "split", wideOnly: true },
  { id: "files", scenario: "files" },
  { id: "metrics", scenario: "metrics" },
  { id: "docker", scenario: "docker" },
  { id: "snippets", scenario: "snippets" },
  { id: "home", scenario: "home" },
  ...THEME_SHOTS.map((theme) => ({
    id: `themes-${theme}`,
    scenario: "hosts",
    theme,
  })),
];

export function capturesFor(source: Source): Capture[] {
  return CAPTURES.filter((c) => source.wide || !c.wideOnly);
}

/**
 * Scenarios for `--media preview`: shots to look at while working on the UI,
 * never sent to a store. Add a scenario here to see it on a phone and a tablet
 * of each platform, in every one of PREVIEW_LOOKS.
 */
export const PREVIEW = [
  "home",
  "home-edit",
  "notifications",
  "tools",
  "settings",
  "settings-look",
  "settings-terminal",
  "sync",
  "plugins",
  "api-keys",
  "account-switcher",
  "find",
  "welcome",
  "link",
  "lock",
  "hosts",
  "host-menu",
  "host-editor",
  "credentials",
  "sessions",
  "sidebar",
  "rail",
  "transfers",
  "live-activity",
  "terminal",
  "split",
  "session-menu",
  "side-list-snippets",
  "side-list-history",
  "key-rows",
  "files",
  "editor",
  "metrics",
  "docker",
  "tunnels",
  "services",
  "snippets",
  "host-actions",
  "approvals",
  "recordings",
  "recording",
  "run-history",
  "host-transfer",
  "host-new",
  "host-new-errors",
  "host-editor-end",
  "host-editor-test",
  "quick-connect",
  "hosts-menu",
  "hosts-filter",
  "hosts-select",
  "hosts-reorder",
  "hosts-customize",
  "login-new",
  "login-key",
  "host-share",
  "host-scan",
  "host-export",
  "host-defaults",
  "host-access",
  "host-action",
  "snippet",
  "snippet-new",
  "snippet-transfer",
  "snippet-run",
  "container",
  "container-stats",
  "container-console",
  "stacks",
  "stack",
  "unit",
  "journal",
  "metrics-end",
  "files-menu",
  "file-menu",
  "file-properties",
  "file-permissions",
  "files-select",
  "files-copy",
  "files-transfers",
  "tab-rename",
  "terminal-files",
  "connections",
  "status-connections",
  "transfers-failed",
  "shortcuts",
  "find-typed",
  "sidebar-pages",
  "home-end",
  "home-server",
  "tool-host",
  "settings-accounts",
  "settings-security",
  "settings-notifications",
  "settings-privacy",
  "settings-backup",
  "settings-about",
  "settings-accounts-server",
  "settings-look-large",
  "settings-terminal-end",
  "settings-search",
  "file-settings",
  "local-data",
  "local-data-export",
  "logs",
  "pin-new",
  "two-factor",
  "two-factor-setup",
  "active-sessions",
  "api-key-new",
  "sync-end",
  "sync-unlink",
  "plugin-settings",
  "link-proxy",
  "link-sign-in",
  "share-target",
  "update-required",
  "home-large",
  "hosts-large",
  "host-editor-large",
  "files-large",
  "terminal-large",
  "gallery-1",
  "gallery-2",
  "gallery-3",
  "gallery-4",
  "gallery-5",
  "gallery-6",
  "gallery-7",
  "gallery-8",
  "gallery-9",
  "gallery-10",
  "gallery-11",
  "gallery-12",
  "gallery-13",
  "gallery-14",
  "gallery-15",
  "gallery-16",
  "gallery-17",
];

/** Preview scenarios that need the sidebar or the status bar of a tablet. */
export const PREVIEW_WIDE = [
  "sidebar-pages",
  "status-connections",
  "terminal-files",
];

/** Preview scenarios of things only an iPhone has. */
export const PREVIEW_IPHONE = ["live-activity"];

/** Both default themes, and two presets with an accent someone picked. */
export const PREVIEW_LOOKS = [
  { theme: "dark" },
  { theme: "light" },
  { theme: "dracula", accent: "4caf50" },
  { theme: "high-contrast-light", accent: "8b3fc9" },
];

export function previewCaptures(source: Source): Capture[] {
  // iPhones and iPads are slow to capture and draw the same screens, so they
  // take the default themes only.
  const looks =
    source.platform === "ios" ? PREVIEW_LOOKS.slice(0, 2) : PREVIEW_LOOKS;
  return PREVIEW.filter(
    (scenario) =>
      (source.wide || !PREVIEW_WIDE.includes(scenario)) &&
      (source.id === "iphone" || !PREVIEW_IPHONE.includes(scenario)),
  ).flatMap((scenario) =>
    looks.map((look) => ({
      id: `${scenario}-${look.theme}`,
      scenario,
      ...look,
    })),
  );
}

/** Whether a list of capture ids, scenarios and themes asks for this one. */
export function wanted(capture: Capture, only: string[]): boolean {
  const looks = only.filter((o) => PREVIEW_LOOKS.some((l) => l.theme === o));
  const shots = only.filter((o) => !looks.includes(o));
  return (
    (!looks.length || looks.includes(capture.theme ?? THEME)) &&
    (!shots.length ||
      shots.includes(capture.id) ||
      shots.includes(capture.scenario))
  );
}

/** Google Play takes at most 8 per type, the App Store 10. */
export const MAX_SLIDES = { ios: 10, android: 8 } as const;
