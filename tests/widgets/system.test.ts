import AsyncStorage from "@react-native-async-storage/async-storage";
import type { SSHHost, Snippet } from "@/types";

/** Stands in for the mockPhone: what is in search and in the pickers now. */
const mockPhone = {
  list: null as string | null,
  search: [] as any[],
  indexing: Promise.resolve(),
};
jest.mock("@/modules/termix-widgets", () => ({
  isWidgetSupported: true,
  isSpotlightSupported: true,
  setWidgetSnapshotJson: jest.fn(async () => true),
  clearWidgetSnapshot: jest.fn(async () => true),
  reloadWidgets: jest.fn(async () => true),
  setPowerSnapshotJson: jest.fn(async () => true),
  setPowerAccessJson: jest.fn(async () => true),
  clearPowerWidget: jest.fn(async () => true),
  setSystemListJson: jest.fn(async (json: string | null) => {
    mockPhone.list = json;
    return true;
  }),
  setSpotlightJson: jest.fn(async (json: string) => {
    await mockPhone.indexing;
    mockPhone.search = JSON.parse(json);
    return true;
  }),
}));

const host = (id: number, over: Partial<SSHHost> = {}) =>
  ({
    id,
    name: `host${id}`,
    ip: `10.0.0.${id}`,
    username: "root",
    tags: ["lab"],
    ...over,
  }) as SSHHost;
const snippet = { id: 5, name: "Uptime", content: "uptime" } as Snippet;

function load() {
  jest.resetModules();
  mockPhone.list = null;
  mockPhone.search = [];
  const storage =
    require("@react-native-async-storage/async-storage") as typeof AsyncStorage;
  return {
    storage: ((storage as any).default ?? storage) as typeof AsyncStorage,
    publish: require("@/widgets/publish") as typeof import("@/widgets/publish"),
    prefs:
      require("@/widgets/system-preferences") as typeof import("@/widgets/system-preferences"),
    widgets:
      require("@/widgets/preferences") as typeof import("@/widgets/preferences"),
  };
}

const settled = () => new Promise((done) => setImmediate(done));
const publishHosts = (m: ReturnType<typeof load>, hosts: SSHHost[]) =>
  m.publish.publishHostSnapshot({
    hosts,
    snippets: [snippet],
    authenticated: true,
  });
const found = () => mockPhone.search.map((item) => item.title);

test("search has the name, address and tags, and loses a host with the host", async () => {
  const m = load();
  await m.storage.clear();
  await publishHosts(m, [host(1), host(2)]);
  await settled();
  expect(mockPhone.search[0]).toEqual({
    id: "1",
    title: "host1",
    detail: "root@10.0.0.1 | lab",
    keywords: ["10.0.0.1", "lab"],
  });
  await settled();
  expect(found()).toEqual(["host1", "host2"]);
  await publishHosts(m, [host(2)]);
  await settled();
  expect(found()).toEqual(["host2"]);
  await publishHosts(m, []);
  await settled();
  expect(found()).toEqual([]);
});

test("search and the pickers are empty after signing out", async () => {
  for (const out of ["resetWidgets", "publishSignedOutSnapshot"] as const) {
    const m = load();
    await m.storage.clear();
    await publishHosts(m, [host(1)]);
    await settled();
    expect(found()).toEqual(["host1"]);
    await m.publish[out]();
    await settled();
    expect(found()).toEqual([]);
    expect(mockPhone.list).toBeNull();
  }
});

test("the search switch and App Lock take hosts out, unless names were allowed", async () => {
  const m = load();
  await m.storage.clear();
  await publishHosts(m, [host(1)]);
  await m.prefs.saveSystemPreferences({ spotlight: false });
  await m.publish.republishWithPreferences();
  await settled();
  expect(found()).toEqual([]);

  await m.prefs.saveSystemPreferences({ spotlight: true });
  await m.storage.setItem("appLockEnabled", "true");
  await m.publish.republishWithPreferences();
  await settled();
  expect(found()).toEqual([]);
  await m.prefs.saveSystemPreferences({ namesWithLock: true });
  await m.publish.republishWithPreferences();
  await settled();
  expect(found()).toEqual(["host1"]);
});

test("search empties at once, also before the hosts have loaded", async () => {
  const m = load();
  await m.storage.clear();
  // From the run before this one.
  mockPhone.search = [{ title: "host1" }];
  await m.publish.republishWithPreferences();
  await settled();
  expect(found()).toEqual(["host1"]);
  await m.storage.setItem("appLockEnabled", "true");
  await m.publish.republishWithPreferences();
  await settled();
  expect(found()).toEqual([]);
});

test("the pickers list every host and follow the widget settings", async () => {
  const m = load();
  await m.storage.clear();
  const many = Array.from({ length: 40 }, (_, i) => host(i + 1));
  await publishHosts(m, many);
  const list = () => JSON.parse(mockPhone.list!);
  expect(list().hosts).toHaveLength(40);
  expect(list().hosts[0]).toEqual({
    id: 1,
    name: "host1",
    subtitle: "root@10.0.0.1",
    url: "termix-mobile://widget/connect?hostId=1&type=terminal",
  });
  // Only the name: the command stays in the app.
  expect(list().snippets).toEqual([{ id: 5, name: "Uptime", folder: "" }]);

  await m.widgets.saveWidgetPreferences({ showAddresses: false });
  await m.publish.republishWithPreferences();
  await settled();
  expect(mockPhone.list).not.toContain("10.0.0.");
  expect(JSON.stringify(mockPhone.search)).not.toContain("10.0.0.");
  await m.widgets.saveWidgetPreferences({ enabled: false });
  await m.publish.publishWidgetsOff();
  expect(list()).toEqual({ version: 1, hosts: [], snippets: [] });
  // Its own switch, so the widgets one leaves it.
  await settled();
  expect(found()).toHaveLength(40);
});

test("a slow search index never holds up the widgets, and gets only the newest", async () => {
  const m = load();
  await m.storage.clear();
  let ready = () => {};
  mockPhone.indexing = new Promise((done) => (ready = done));
  await publishHosts(m, [host(1)]);
  await publishHosts(m, [host(1), host(2)]);
  await publishHosts(m, [host(3)]);
  expect(JSON.parse(mockPhone.list!).hosts.map((h: any) => h.id)).toEqual([3]);
  const { setSpotlightJson } = require("@/modules/termix-widgets");
  ready();
  await settled();
  expect(setSpotlightJson).toHaveBeenCalledTimes(2);
  expect(found()).toEqual(["host3"]);
});

test("a snippet stays allowed until its command changes", async () => {
  const m = load();
  await m.storage.clear();
  const { allowSnippet, isSnippetAllowed, loadSystemPreferences } = m.prefs;
  expect(isSnippetAllowed(await loadSystemPreferences(), snippet)).toBe(false);
  const prefs = await allowSnippet(snippet, true);
  expect(isSnippetAllowed(prefs, snippet)).toBe(true);
  expect(isSnippetAllowed(prefs, { ...snippet, content: "rm -rf /" })).toBe(
    false,
  );
  expect(isSnippetAllowed(prefs, { ...snippet, id: 6 })).toBe(false);
  expect(isSnippetAllowed(await allowSnippet(snippet, false), snippet)).toBe(
    false,
  );
});
