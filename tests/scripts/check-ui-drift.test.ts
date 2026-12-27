import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const {
  problemsIn,
  scan,
  scriptFaults,
} = require("../../scripts/check-ui-drift.cjs");

const rules = (source: string): string[] =>
  scriptFaults(source).map((f: { rule: string }) => f.rule);
const cls = (name: string) => rules(`const a = <View className="${name}" />;`);

test("token classes and layout pass", () => {
  expect(
    cls(
      "flex-1 flex-row items-center gap-2 p-3 px-4 py-6 w-full h-touch min-h-control text-small text-fg-dim font-strong rounded-card w-1/2 border-0 bg-transparent active:opacity-50",
    ),
  ).toEqual([]);
});

test.each([
  ["text-red-500", "raw-color"],
  ["text-muted-foreground", "raw-color"],
  ["bg-card", "line"],
  ["text-fg/40", "raw-color"],
  ["p-5", "scale"],
  ["-mt-0.5", "scale"],
  ["text-sm", "scale"],
  ["font-bold", "scale"],
  ["rounded-full", "scale"],
  ["text-[11px]", "arbitrary"],
  ["w-[42px]", "arbitrary"],
  ["uppercase", "uppercase"],
  ["border", "line"],
  ["active:bg-hover", "line"],
  ["shadow-menu", "line"],
  ["animate-spin", "motion"],
])("the class %s is a %s fault", (name, rule) => {
  expect(cls(name)).toEqual([rule]);
});

test("classes count in any string, but not plain words, types or comments", () => {
  expect(rules('const BOX = `border-b ${on ? "p-5" : ""}`;')).toEqual([
    "line",
    "scale",
  ]);
  expect(
    rules(
      'type A = "p-5"; /* p-5 #fff */ const kind = "border"; // text-sm\nimport x from "./p-5";',
    ),
  ).toEqual([]);
});

test("raw colors and style numbers", () => {
  expect(rules('const c = "#ff0000"; const d = "rgba(0, 0, 0, 0.5)";')).toEqual(
    ["raw-color", "raw-color"],
  );
  expect(rules('const url = "/page#abc"; const n = "issue #12";')).toEqual([]);
  expect(
    rules("const a = <View style={{ padding: 12, width: on ? 8 : 0 }} />;"),
  ).toEqual(["raw-length", "raw-length"]);
  expect(
    rules("const a = <View style={{ padding: SPACE[3], top: 0, flex: 1 }} />;"),
  ).toEqual([]);
  expect(rules("const s = StyleSheet.create({ a: { height: 20 } });")).toEqual([
    "raw-length",
  ]);
  // A size that is data, not a style.
  expect(rules("resize({ width: 80, height: 24 });")).toEqual([]);
});

test("lines, backgrounds and caps in a style", () => {
  expect(
    rules(
      'const a = { backgroundColor: c("frame"), borderTopWidth: LINE, elevation: 0 };',
    ),
  ).toEqual(["line", "line"]);
  expect(rules('const a = { backgroundColor: "transparent" };')).toEqual([]);
  expect(rules('const a = { textTransform: "uppercase" };')).toContain(
    "uppercase",
  );
});

test("motion, dialogs and Lucide", () => {
  expect(rules("Animated.timing(v, {}).start();")).toEqual(["motion"]);
  expect(rules("LayoutAnimation.easeInEaseOut();")).toEqual(["motion"]);
  expect(rules("x.value = withSpring(1);")).toEqual(["motion"]);
  expect(rules("const a = <Animated.View entering={FadeIn} />;")).toEqual([
    "motion",
  ]);
  expect(rules("list.scrollTo({ animated: true });")).toEqual(["motion"]);
  expect(rules('import { Modal, View } from "react-native";')).toEqual([
    "dialog",
  ]);
  expect(rules('Alert.alert("Sure?");')).toEqual(["dialog"]);
  expect(rules('import { X } from "lucide-react-native";')).toEqual(["lucide"]);
});

test("a color name that is not a token draws nothing, so it is a fault", () => {
  expect(cls("text-foo")).toEqual(["raw-color"]);
  expect(cls("text-center text-title text-fg")).toEqual([]);
  // A lone word like this is an id.
  expect(rules('const a = { id: "text-size" };')).toEqual([]);
});

describe("a tree", () => {
  let root: string;
  const file = (name: string, body: string) => {
    const full = path.join(root, name);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, body);
  };
  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), "drift-"));
  });
  afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

  test("any fault is a problem that names its file and line", () => {
    file("src/screens/A.tsx", 'const a = "p-3 gap-2";');
    expect(problemsIn(scan(root))).toEqual([]);
    file("app/b.tsx", '\nconst a = "p-5 m-5";');
    const [problem, ...rest] = problemsIn(scan(root));
    expect(rest).toEqual([]);
    expect(problem).toContain("app/b.tsx: a Tailwind default class");
    expect(problem).toContain("line 2: p-5, line 2: m-5");
  });

  test("the shared parts draw lines, but have no values of their own", () => {
    file("src/ui/Part.tsx", 'const a = "border border-line bg-frame p-3";');
    expect(problemsIn(scan(root))).toEqual([]);
    file("src/ui/Part.tsx", 'const a = "border border-line p-5";');
    expect(problemsIn(scan(root))).toHaveLength(1);
  });

  test("only the plugin area names Lucide icons", () => {
    const body = 'import { X } from "lucide-react-native";';
    file("src/features/plugin-webview/icons.ts", body);
    expect(problemsIn(scan(root))).toEqual([]);
    file("src/ui/icons.ts", body);
    expect(problemsIn(scan(root))).toHaveLength(1);
  });
});

test("the app has no faults", () => {
  expect(problemsIn(scan())).toEqual([]);
});
