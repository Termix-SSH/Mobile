import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const { check, scriptFaults } = require("../../scripts/check-ui-drift.cjs");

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

describe("the baseline", () => {
  let root: string;
  let baselineFile: string;
  const file = (name: string, body: string) => {
    const full = path.join(root, name);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, body);
  };
  const saved = () => JSON.parse(fs.readFileSync(baselineFile, "utf8"));
  const start = { "src/screens/A.tsx": { scale: 2 } };

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), "drift-"));
    baselineFile = path.join(root, "baseline.json");
    fs.writeFileSync(baselineFile, JSON.stringify(start, null, 2) + "\n");
    file("src/screens/A.tsx", 'const a = "p-5 m-5";');
    file("src/ui/Part.tsx", 'const a = "p-5 border-line";');
  });
  afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

  test("the same counts pass and leave the file alone", () => {
    expect(check({ root, baselineFile })).toEqual({
      problems: [],
      shrunk: false,
    });
    expect(saved()).toEqual(start);
  });

  test("a higher count, another rule or a new file fails", () => {
    file("src/screens/A.tsx", 'const a = "p-5 m-5 h-5";');
    file("src/screens/B.tsx", 'const a = "text-[11px]";');
    const { problems } = check({ root, baselineFile });
    expect(problems).toHaveLength(2);
    expect(problems[0]).toContain("src/screens/A.tsx: 3 x");
    expect(problems[0]).toContain("2 allowed");
    expect(problems[1]).toContain("src/screens/B.tsx: 1 x");
    expect(saved()).toEqual(start);
  });

  test("a lower count is written back, unless told not to", () => {
    file("src/screens/A.tsx", 'const a = "p-5";');
    expect(check({ root, baselineFile, write: false }).shrunk).toBe(true);
    expect(saved()).toEqual(start);
    expect(check({ root, baselineFile }).shrunk).toBe(true);
    expect(saved()).toEqual({ "src/screens/A.tsx": { scale: 1 } });
  });

  test("one file going down does not hide another going up", () => {
    file("src/screens/A.tsx", 'const a = "p-5";');
    file("src/screens/B.tsx", 'const a = "p-5";');
    expect(check({ root, baselineFile }).problems).toHaveLength(1);
    expect(saved()).toEqual(start);
  });
});
