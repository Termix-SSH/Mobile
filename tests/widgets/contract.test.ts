import fs from "node:fs";
import path from "node:path";

// The widget snapshot is decoded by TypeScript, Swift and Kotlin. Nothing in the
// compilers catches a field renamed on one side only, so this does.
const root = path.join(__dirname, "../..");
const widgetModule = path.join(root, "modules", "termix-widgets");
const kotlinDir = [
  "android",
  "src",
  "main",
  "java",
  "expo",
  "modules",
  "termixwidgets",
];
const read = (...segments: string[]) =>
  fs.readFileSync(path.join(...segments), "utf8");

const typescript = read(root, "src", "widgets", "types.ts");
const swift = read(widgetModule, "ios", "widget", "WidgetModels.swift");
const kotlin = read(widgetModule, ...kotlinDir, "WidgetSnapshot.kt");

function single(source: string, pattern: RegExp) {
  const match = source.match(pattern);
  expect(match).not.toBeNull();
  return match![1];
}

test("the payload version is the same on all three sides", () => {
  const versions = new Set([
    single(typescript, /SNAPSHOT_VERSION\s*=\s*(\d+)/),
    single(swift, /supportedVersion\s*=\s*(\d+)/),
    single(kotlin, /SUPPORTED_VERSION\s*=\s*(\d+)/),
  ]);
  expect(versions.size).toBe(1);
});

function tsFields(name: string, source = typescript) {
  return single(
    source,
    new RegExp(`export interface ${name} \\{([\\s\\S]*?)\\n\\}`),
  )
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => /^\w+\??:/.test(line))
    .map((line) => line.split(/\??:/)[0])
    .sort();
}

function swiftFields(name: string, source = swift) {
  const body = single(
    source,
    new RegExp(`struct ${name}\\b[^{]*\\{([\\s\\S]*?)\\n *\\}`),
  );
  return [...body.matchAll(/^ +let (\w+):/gm)].map((m) => m[1]).sort();
}

function kotlinFields(name: string, source = kotlin) {
  const body = single(
    source,
    new RegExp(`data class ${name}\\(([\\s\\S]*?)\\n\\)`),
  );
  return [...body.matchAll(/val (\w+):/g)].map((m) => m[1]).sort();
}

test.each([
  ["WidgetSnapshot", "WidgetSnapshot"],
  ["WidgetPalette", "WidgetPalette"],
  ["WidgetSummary", "HostSummary"],
  ["WidgetHostEntry", "HostEntry"],
  ["WidgetSnippetEntry", "SnippetEntry"],
])("%s has the same fields in Swift and Kotlin", (ts, native) => {
  const expected = tsFields(ts);
  expect(swiftFields(native)).toEqual(expected);
  expect(kotlinFields(native)).toEqual(expected);
  // Kotlin parses by string key, so a matching property name is not enough.
  for (const field of expected) {
    if (field !== "url") expect(kotlin).toContain(`"${field}"`);
  }
});

test("both native sides use the shared snapshot key", () => {
  const key = "termix.widget.snapshot.v1";
  expect(read(widgetModule, "ios", "TermixWidgetsModule.swift")).toContain(key);
  expect(read(widgetModule, "ios", "widget", "SharedStore.swift")).toContain(
    key,
  );
  expect(read(widgetModule, ...kotlinDir, "SnapshotStore.kt")).toContain(key);
});

test("app.json registers the widget config plugin", () => {
  const appJson = JSON.parse(read(root, "app.json"));
  const names = (appJson.expo?.plugins ?? []).map((p: unknown) =>
    Array.isArray(p) ? p[0] : p,
  );
  expect(names).toContain("./plugins/withTermixWidgets.js");
});

// Shortcuts, Control Center, the quick tile and the Live Activity.
const system = read(root, "src", "widgets", "system.ts");
const intents = read(widgetModule, "ios", "intents", "TermixIntents.swift");
const bridge = read(widgetModule, "ios", "SystemBridge.swift");
const systemKotlin = read(widgetModule, ...kotlinDir, "SystemList.kt");

test("the host and snippet list reads the same on every side", () => {
  for (const name of ["SystemHost", "SystemSnippet", "SystemList"]) {
    expect(swiftFields(name, intents)).toEqual(tsFields(name, system));
  }
  expect(kotlinFields("SystemHost", systemKotlin)).toEqual(
    tsFields("SystemHost", system),
  );
  const versions = [
    single(system, /SYSTEM_LIST_VERSION = (\d+)/),
    single(intents, /supportedVersion = (\d+)/),
    single(systemKotlin, /SUPPORTED_VERSION = (\d+)/),
  ];
  expect(new Set(versions).size).toBe(1);
  expect(swiftFields("Item", bridge)).toEqual(
    tsFields("SpotlightItem", system),
  );
});

test("the Live Activity decodes what the app sends", () => {
  const ts = read(root, "src", "core", "sessions", "live-activity.ts");
  const shared = read(
    widgetModule,
    "ios",
    "shared",
    "TermixSessionAttributes.swift",
  );
  expect(swiftFields("ContentState", shared)).toEqual(
    tsFields("ActivityContent", ts),
  );
  expect(swiftFields("ActivityRow", shared)).toEqual(
    tsFields("ActivityRow", ts),
  );
});

test("the intents and the native module use the same names", () => {
  for (const name of [
    '"termix.system.list.v1"',
    '"termix.system.request."',
    '"TermixSystemRequest"',
    '"TermixSystemResult"',
  ]) {
    expect(intents).toContain(name);
    expect(bridge).toContain(name);
  }
  expect(systemKotlin).toContain('"termix.system.list.v1"');
  const updater = '"TermixShortcutsUpdater"';
  expect(bridge).toContain(updater);
  expect(read(widgetModule, "ios", "app", "TermixShortcuts.swift")).toContain(
    "@objc(TermixShortcutsUpdater)",
  );
});

test("every action needs an unlocked phone and runs inside the app", () => {
  const actions = [...intents.matchAll(/struct (\w+): AppIntent \{/g)];
  expect(actions).toHaveLength(3);
  expect(intents.match(/openAppWhenRun = true/g)).toHaveLength(3);
  expect(intents.match(/= \.requiresAuthentication/g)).toHaveLength(3);
});
