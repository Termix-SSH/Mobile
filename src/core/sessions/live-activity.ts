import {
  endLiveActivity,
  isLiveActivitySupported,
  showLiveActivity,
} from "@/modules/termix-widgets";
import {
  sumTransfers,
  transferActivity,
  transferPercent,
  type TransferActivity,
  type TransferEntry,
} from "@/core/transfers";
import { t as tr } from "@/i18n";
import { STATE_TEXT } from "./background";
import { sessionLifecycle, type SessionLifecycle } from "./lifecycle";
import {
  isLive,
  sessionStatus,
  type SessionState,
  type SessionStatusStore,
} from "./status";

/** One session on the lock screen. Same fields as the Swift ActivityRow. */
export interface ActivityRow {
  id: string;
  name: string;
  state: string;
  tone: "ok" | "warn" | "off";
  /** Epoch seconds it connected, for the running clock. */
  since: number | null;
  url: string;
}

/** Everything the Live Activity draws. The Swift side only lays it out. */
export interface ActivityContent {
  title: string;
  rows: ActivityRow[];
  /** "+2" when more are open than fit. */
  more: string;
  transfer: { text: string; percent: number | null } | null;
  /** Shown once iOS has stopped the app and the rest is old. */
  staleText: string;
}

export interface ActivityTab {
  id: string;
  title: string;
}

export const MAX_ACTIVITY_ROWS = 3;
const MAX_NAME = 40;
/** iOS keeps the app going for about this long after it leaves the screen. */
const AWAY_MS = 25_000;
/** An app that crashed can't end its activity, so it goes old by itself. */
const FRESH_MS = 10 * 60_000;
const REFRESH_MS = 5 * 60_000;
/** Transfers report many times a second. */
const MIN_GAP_MS = 1000;

export function sessionLink(id: string): string {
  return `termix-mobile://widget/session?id=${encodeURIComponent(id)}`;
}

function tone(state: SessionState): ActivityRow["tone"] {
  if (state === "connected") return "ok";
  return state === "offline" ? "off" : "warn";
}

/** What to show, or null when nothing is open. */
export function activityContent(input: {
  /** In the order to show them, the one in front first. */
  tabs: ActivityTab[];
  states: Readonly<Record<string, { state: SessionState }>>;
  since: ReadonlyMap<string, number>;
  transfers: TransferEntry[];
  /** Off hides which hosts these are. */
  names: boolean;
}): ActivityContent | null {
  const running = input.transfers.filter((e) => e.active > 0);
  const moving = new Set(running.map((e) => e.sessionId));
  const open = input.tabs
    .filter((tab) => {
      const s = input.states[tab.id];
      return moving.has(tab.id) || (!!s && isLive(s.state));
    })
    // What is copying files comes first: its progress is what you wait for.
    .sort((a, b) => Number(moving.has(b.id)) - Number(moving.has(a.id)));
  if (!open.length) return null;

  const sum = sumTransfers(running);
  const percent = sum ? transferPercent(sum) : null;
  return {
    title: tr("sessions.background.sessionsOpen", { count: open.length }),
    rows: open.slice(0, MAX_ACTIVITY_ROWS).map((tab) => {
      const state = input.states[tab.id]?.state ?? "connected";
      return {
        id: tab.id,
        name: input.names
          ? tab.title.slice(0, MAX_NAME)
          : tr("sessions.liveActivity.session"),
        state: STATE_TEXT[state],
        tone: tone(state),
        since: state === "connected" ? (input.since.get(tab.id) ?? null) : null,
        url: sessionLink(tab.id),
      };
    }),
    more:
      open.length > MAX_ACTIVITY_ROWS
        ? `+${open.length - MAX_ACTIVITY_ROWS}`
        : "",
    transfer: sum
      ? {
          text: tr("sessions.liveActivity.transfers", { count: sum.active }),
          percent,
        }
      : null,
    staleText: tr("sessions.liveActivity.paused"),
  };
}

interface Deps {
  available: boolean;
  lifecycle: Pick<SessionLifecycle, "isActive" | "watch">;
  status: Pick<SessionStatusStore, "getSnapshot" | "subscribe">;
  transfers: Pick<TransferActivity, "getSnapshot" | "subscribe">;
  native: {
    /** Starts it or changes it. False when iOS did not allow it. */
    show: (json: string, staleAt: number) => Promise<boolean>;
    end: () => Promise<void>;
  };
  now: () => number;
}

const defaultDeps = (): Deps => ({
  available: isLiveActivitySupported,
  lifecycle: sessionLifecycle,
  status: sessionStatus,
  transfers: transferActivity,
  native: { show: showLiveActivity, end: endLiveActivity },
  now: Date.now,
});

/**
 * iPhone: keeps one Live Activity on the lock screen and Dynamic Island while
 * sessions are open or files copy. iOS lets an app start one only while it is
 * on screen, and stops the app soon after it leaves, so the activity says it is
 * paused from then on.
 */
export class LiveActivity {
  private tabs: ActivityTab[] = [];
  private options = { on: false, names: false };
  private since = new Map<string, number>();
  private running = false;
  private refused = false;
  private shownKey = "";
  private shownAt = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private stops: (() => void)[] = [];
  private deps: Deps | null = null;

  start(deps: Deps = defaultDeps()) {
    this.stop();
    if (!deps.available) return;
    this.deps = deps;
    // One left by an app that was closed says nothing true any more.
    void deps.native.end();
    this.stops = [
      deps.status.subscribe(() => this.sync()),
      deps.transfers.subscribe(() => this.sync()),
      deps.lifecycle.watch(() => {
        this.refused = false;
        this.sync();
      }),
    ];
    this.sync();
  }

  stop() {
    this.stops.forEach((s) => s());
    this.stops = [];
    this.clearTimer();
    this.end();
    this.deps = null;
  }

  setTabs(tabs: ActivityTab[]) {
    this.tabs = tabs;
    this.sync();
  }

  setOptions(options: { on: boolean; names: boolean }) {
    this.options = options;
    this.sync();
  }

  private clearTimer() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  private later(ms: number) {
    this.clearTimer();
    this.timer = setTimeout(() => {
      this.timer = null;
      this.sync();
    }, ms);
  }

  private end() {
    this.shownKey = "";
    if (!this.running) return;
    this.running = false;
    void this.deps?.native.end();
  }

  private noteTimes(now: number) {
    const states = this.deps!.status.getSnapshot();
    for (const id of [...this.since.keys()]) {
      if (!states[id] || !isLive(states[id].state)) this.since.delete(id);
    }
    for (const [id, s] of Object.entries(states)) {
      if (s.state === "connected" && !this.since.has(id)) {
        this.since.set(id, Math.floor(now / 1000));
      }
    }
  }

  private sync() {
    const deps = this.deps;
    if (!deps) return;
    const now = deps.now();
    this.noteTimes(now);
    const content = this.options.on
      ? activityContent({
          tabs: this.tabs,
          states: deps.status.getSnapshot(),
          since: this.since,
          transfers: deps.transfers.getSnapshot(),
          names: this.options.names,
        })
      : null;
    if (!content) {
      this.clearTimer();
      this.end();
      return;
    }
    const active = deps.lifecycle.isActive;
    if (!this.running && (!active || this.refused)) return;

    const json = JSON.stringify(content);
    const key = `${active}|${json}`;
    const age = now - this.shownAt;
    if (this.running && key === this.shownKey && age < REFRESH_MS) {
      if (!this.timer) this.later(REFRESH_MS - age);
      return;
    }
    if (this.running && age < MIN_GAP_MS && active) {
      this.later(MIN_GAP_MS - age);
      return;
    }
    this.running = true;
    this.shownKey = key;
    this.shownAt = now;
    this.later(REFRESH_MS);
    void deps.native
      .show(json, now + (active ? FRESH_MS : AWAY_MS))
      .catch(() => false)
      .then((ok) => {
        if (ok || !this.running) return;
        // Live Activities are off for the app. The next time it opens tries again.
        this.running = false;
        this.refused = true;
        this.shownKey = "";
        this.clearTimer();
      });
  }
}

export const liveActivity = new LiveActivity();
