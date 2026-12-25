import { activityContent, LiveActivity } from "@/core/sessions/live-activity";
import { SessionStatusStore } from "@/core/sessions/status";
import { TransferActivity } from "@/core/transfers";

const flush = async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};

function transferSource(sessionId: string, hostName: string) {
  let sum = { active: 0, failed: 0, done: 0, total: 0 };
  let tell = () => {};
  return {
    source: {
      sessionId,
      hostName,
      subscribe: (l: () => void) => {
        tell = l;
        return () => {};
      },
      read: () => sum,
      cancel: () => {},
      clear: () => {},
    },
    set: (next: Partial<typeof sum>) => {
      sum = { ...sum, ...next };
      tell();
    },
  };
}

function setup(allowed = true) {
  const status = new SessionStatusStore();
  const transfers = new TransferActivity();
  let watcher = () => {};
  let now = 1_000_000;
  const lifecycle = {
    isActive: true,
    watch: (l: () => void) => {
      watcher = l;
      return () => {};
    },
  };
  const native = {
    show: jest.fn(async (_json: string, _staleAt: number) => allowed),
    end: jest.fn(async () => {}),
  };
  const activity = new LiveActivity();
  activity.setOptions({ on: true, names: true });
  activity.start({
    available: true,
    lifecycle,
    status,
    transfers,
    native,
    now: () => now,
  });
  native.end.mockClear();
  return {
    activity,
    status,
    transfers,
    native,
    lifecycle,
    away: (on: boolean) => {
      lifecycle.isActive = !on;
      watcher();
    },
    pass: (ms: number) => {
      now += ms;
      jest.advanceTimersByTime(ms);
    },
    now: () => now,
    last: () => JSON.parse(native.show.mock.calls.at(-1)![0]),
  };
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test("starts with the first session, follows it and ends with the last", async () => {
  const s = setup();
  expect(s.native.show).not.toHaveBeenCalled();
  s.activity.setTabs([{ id: "a", title: "web1" }]);
  s.status.set("a", { state: "connecting" });
  expect(s.native.show).toHaveBeenCalledTimes(1);
  expect(s.last()).toMatchObject({
    title: "1 session open",
    rows: [{ name: "web1", state: "Connecting", tone: "warn", since: null }],
    transfer: null,
  });
  await flush();
  s.pass(2000);
  s.status.set("a", { state: "connected" });
  expect(s.last().rows[0]).toEqual({
    id: "a",
    name: "web1",
    state: "Connected",
    tone: "ok",
    since: Math.floor(s.now() / 1000),
    url: "termix-mobile://widget/session?id=a",
  });
  await flush();
  expect(s.native.end).not.toHaveBeenCalled();
  s.status.remove("a");
  expect(s.native.end).toHaveBeenCalledTimes(1);
  expect(jest.getTimerCount()).toBe(0);
});

test("transfer progress goes out at most once a second, the end state always", async () => {
  const s = setup();
  s.activity.setTabs([
    { id: "a", title: "web1" },
    { id: "b", title: "nas" },
  ]);
  s.status.set("a", { state: "connected" });
  s.status.set("b", { state: "connected" });
  s.pass(1000);
  await flush();
  const files = transferSource("b", "nas");
  s.transfers.register(files.source);
  s.native.show.mockClear();
  s.pass(1000);
  for (let i = 1; i <= 50; i++) {
    files.set({ active: 2, done: i, total: 200 });
  }
  expect(s.native.show).toHaveBeenCalledTimes(1);
  s.pass(1000);
  await flush();
  expect(s.native.show).toHaveBeenCalledTimes(2);
  // The host that copies files is the first row.
  expect(s.last().rows.map((r: any) => r.name)).toEqual(["nas", "web1"]);
  expect(s.last().transfer).toEqual({ text: "2 transfers", percent: 25 });
  files.set({ active: 0, done: 0, total: 0 });
  s.pass(1000);
  expect(s.last().transfer).toBeNull();
});

test("goes old soon after the app leaves the screen, and fresh again when back", async () => {
  const s = setup();
  s.activity.setTabs([{ id: "a", title: "web1" }]);
  s.status.set("a", { state: "connected" });
  await flush();
  const fresh = s.native.show.mock.calls.at(-1)![1] - s.now();
  expect(fresh).toBe(10 * 60_000);
  s.away(true);
  expect(s.native.show.mock.calls.at(-1)![1] - s.now()).toBe(25_000);
  s.away(false);
  s.pass(1000);
  expect(s.native.show.mock.calls.at(-1)![1] - s.now()).toBe(fresh);
  // Nothing changes for a long time, so it is told again before it goes old.
  s.native.show.mockClear();
  s.pass(5 * 60_000);
  expect(s.native.show).toHaveBeenCalledTimes(1);
});

test("never starts away from the screen, and a refusal waits for the next visit", async () => {
  const s = setup(false);
  s.away(true);
  s.activity.setTabs([{ id: "a", title: "web1" }]);
  s.status.set("a", { state: "connected" });
  expect(s.native.show).not.toHaveBeenCalled();
  s.away(false);
  await flush();
  expect(s.native.show).toHaveBeenCalledTimes(1);
  s.status.set("a", { state: "reconnecting" });
  s.pass(5000);
  expect(s.native.show).toHaveBeenCalledTimes(1);
  s.away(false);
  expect(s.native.show).toHaveBeenCalledTimes(2);
});

test("off ends it, and hidden names never reach the lock screen", async () => {
  const s = setup();
  s.activity.setTabs([{ id: "a", title: "web1.example.com" }]);
  s.status.set("a", { state: "connected" });
  await flush();
  s.activity.setOptions({ on: true, names: false });
  s.pass(1000);
  expect(s.last().rows[0].name).toBe("Session");
  expect(JSON.stringify(s.last())).not.toContain("web1");
  s.activity.setOptions({ on: false, names: false });
  expect(s.native.end).toHaveBeenCalledTimes(1);
});

test("shows three rows and says how many more there are", () => {
  const tabs = ["a", "b", "c", "d", "e"].map((id) => ({ id, title: id }));
  const content = activityContent({
    tabs,
    states: Object.fromEntries(
      tabs.map((tab) => [
        tab.id,
        { state: tab.id === "e" ? ("failed" as const) : ("offline" as const) },
      ]),
    ),
    since: new Map(),
    transfers: [],
    names: true,
  });
  expect(content?.rows.map((r) => r.id)).toEqual(["a", "b", "c"]);
  expect(content?.rows[0]).toMatchObject({ tone: "off" });
  expect(content?.more).toBe("+1");
  // ActivityKit refuses more than 4 KB.
  expect(JSON.stringify(content).length).toBeLessThan(2000);
});
