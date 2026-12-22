#!/usr/bin/env node
/**
 * Stops screens drifting away from the theme tokens (core's DESIGN.md).
 *
 * Every visual value comes from the tokens, lines and backgrounds are drawn
 * only by the shared parts in src/ui and src/components, and nothing moves but
 * the list in src/ui/motion.ts. Old screens still break this, so
 * ui-drift-baseline.json holds their counts per file and rule. A new file or a
 * higher count fails. Lower counts are written back, except on CI, so the
 * baseline only shrinks.
 *
 *   npm run check:drift             check src and app
 *   npm run check:drift -- --list   show every fault, baseline or not
 */

const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const core = require("../src/constants/core-tokens.json");

const ROOT = path.resolve(__dirname, "..");
const BASELINE = path.join(__dirname, "ui-drift-baseline.json");

const RULES = {
  "raw-color":
    "a color that is not a theme token (hex, rgb(), a palette or old color class, a see through mix)",
  "raw-length":
    "a number for a size or space in a style (use @/constants/tokens)",
  scale:
    "a Tailwind default class that is not a token (spacing, size, text, font, corner, shadow)",
  arbitrary: "an arbitrary Tailwind value like w-[13px] or bg-[#fff]",
  uppercase: "an all caps label",
  lucide: "a Lucide icon outside the plugin area (use @/ui icons)",
  line: "a line, shadow or background set outside the shared parts (use Pane, Card and the other parts)",
  motion: "something that moves and is not in src/ui/motion.ts",
  dialog: "React Native's Modal or Alert (use Sheet, useConfirm or toast)",
};

/** Folders no rule looks at. */
const SKIP = [
  // The shared parts.
  "src/ui/",
  "src/components/",
  // The themes and tokens.
  "src/constants/",
  "src/i18n/",
];

/** Paths a single rule never looks at, and why. */
const EXEMPT = {
  // Plugins name Lucide icons in their manifests.
  lucide: ["src/features/plugin-webview/"],
  "raw-color": [
    // Turns the tokens into color strings.
    "src/contexts/ThemeContext.tsx",
    // Colors in the developer console.
    "src/core/log/logger.ts",
    // Scanners need black on white.
    "src/features/host-transfer/QrCode.tsx",
  ],
  // Shows the parts, never in a normal build.
  line: ["src/showcase/Gallery.tsx"],
};

const PALETTE =
  "red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone";
// Colors from before core's tokens, still in tailwind.config.js.
const OLD_COLORS =
  "accent-brand|accent-text|warning-text|success-text|destructive-text|accent-foreground|primary-foreground|background|foreground|card(?:-foreground)?|popover(?:-foreground)?|secondary(?:-foreground)?|muted(?:-foreground)?|sidebar|destructive|warning|success|terminal-bg|border|input|ring|surface(?:-dim)?|chart-\\d";
const COLOR_UTIL =
  "bg|text|border(?:-[trblxyse])?|fill|stroke|ring|outline|from|via|to|divide|shadow|decoration|accent|caret|placeholder";
const RAW_CLASS = new RegExp(
  `^(?:${COLOR_UTIL})-(?:(?:${PALETTE})-\\d{2,3}|white|black|${OLD_COLORS})(?:\\/\\d+)?$`,
);
const SEE_THROUGH = new RegExp(`^(?:${COLOR_UTIL})-[a-z][\\w-]*\\/\\d+$`);
const HEX =
  /(?<![\w&$/])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])/g;
const COLOR_FN = /\b(?:rgba?|hsla?)\(/g;

// Longest first, so inset-x-2 is read as inset-x and not inset.
const SPACING_UTIL =
  "p|px|py|pt|pr|pb|pl|ps|pe|m|mx|my|mt|mr|mb|ml|ms|me|gap|gap-x|gap-y|space-x|space-y|w|h|size|min-w|min-h|max-w|max-h|inset|inset-x|inset-y|top|right|bottom|left|start|end|translate-x|translate-y|basis"
    .split("|")
    .sort((a, b) => b.length - a.length)
    .join("|");
const SPACING_CLASS = new RegExp(`^-?(?:${SPACING_UTIL})-(.+)$`);
const SPACING_OK = new Set([
  "0",
  ...core.tokens
    .filter((t) => t.group === "spacing")
    .map((t) => t.name.replace("space-", "")),
]);
const OTHER_SCALE = [
  /^text-(?:2xs|meta|row|screen-title|xs|sm|base|lg|\d?xl)$/,
  /^font-(?:sans|serif|thin|extralight|light|medium|semibold|bold|extrabold|black)$/,
  /^leading-/,
  /^tracking-/,
  /^rounded(?:-[trblse]{1,2})?(?:-(?:none|xs|sm|md|lg|xl|2xl|3xl|full))?$/,
  /^shadow(?:-(?:2xs|xs|sm|md|lg|xl|2xl|inner))?$/,
];

// Arbitrary values that are layout, not a visual value.
const ARBITRARY_OK =
  /^-?(?:z|order|aspect|flex|rotate|scale|(?:min-|max-)?[wh]-\[\d+(?:\.\d+)?%\]$)/;

const LINE_CLASS =
  /^(?:(?:border|divide|outline|ring)(?:-.+)?|shadow(?:-.+)?|bg-.+)$/;
const LINE_OK = new Set([
  "border-0",
  "outline-none",
  "ring-0",
  "shadow-none",
  "bg-transparent",
  // The box size in the CSS of a web view, not a line.
  "border-box",
  "border-box;",
]);
const MOTION_CLASS =
  /^(?:transition(?:-.+)?|animate-.+|duration-.+|ease-.+|delay-.+)$/;

/** A class with its variants (active:, dark:) and ! taken off. */
function baseClass(token) {
  let depth = 0;
  let start = 0;
  for (let i = 0; i < token.length; i++) {
    const c = token[i];
    if (c === "[") depth++;
    else if (c === "]") depth--;
    else if (c === ":" && depth === 0) start = i + 1;
  }
  return token.slice(start).replace(/^!|!$/g, "");
}

function classFaults(token) {
  const faults = [];
  const cls = baseClass(token);
  if (!cls) return faults;
  if (RAW_CLASS.test(cls) || SEE_THROUGH.test(cls)) faults.push("raw-color");
  const value = SPACING_CLASS.exec(cls)?.[1];
  if (
    value &&
    /^(?:\d|px$)/.test(value) &&
    !SPACING_OK.has(value) &&
    !/^\d+\/\d+$/.test(value)
  )
    faults.push("scale");
  if (OTHER_SCALE.some((re) => re.test(cls))) faults.push("scale");
  if (/-\[/.test(cls) && !ARBITRARY_OK.test(cls)) faults.push("arbitrary");
  if (cls === "uppercase") faults.push("uppercase");
  if (LINE_CLASS.test(cls) && !LINE_OK.has(cls)) faults.push("line");
  if (MOTION_CLASS.test(cls)) faults.push("motion");
  return faults;
}

const LENGTH_KEY =
  /^(?:(?:padding|margin)(?:Top|Right|Bottom|Left|Start|End|Horizontal|Vertical)?|gap|rowGap|columnGap|fontSize|lineHeight|letterSpacing|border\w*(?:Width|Radius))$/;
// These names are common in plain data, so only a style counts.
const BOX_KEY =
  /^(?:(?:min|max)?(?:[wW]idth|[hH]eight)|top|right|bottom|left|start|end|flexBasis)$/;
const LINE_KEY =
  /^(?:backgroundColor|border\w*(?:Color|Width)|outline\w*|shadow(?:Color|Offset|Opacity|Radius)|elevation|boxShadow)$/;

const MOVES =
  /^(?:LayoutAnimation|Animated\.(?:timing|spring|loop|decay)|with(?:Timing|Spring|Repeat|Decay))$/;

const nameOf = (node) =>
  node && (ts.isIdentifier(node) || ts.isStringLiteral(node)) ? node.text : "";

/** Whether an object literal is given to a style prop, type or sheet. */
function inStyle(node) {
  for (let n = node.parent; n; n = n.parent) {
    if (ts.isJsxAttribute(n)) return /style$/i.test(n.name.getText());
    if (ts.isPropertyAssignment(n) && /style$/i.test(nameOf(n.name)))
      return true;
    if (ts.isVariableDeclaration(n) && n.type)
      return /Style\b/.test(n.type.getText());
    if (ts.isAsExpression(n) || ts.isSatisfiesExpression(n)) {
      if (/Style\b/.test(n.type.getText())) return true;
    }
    if (ts.isCallExpression(n)) {
      const callee = n.expression.getText();
      if (callee === "StyleSheet.create") return true;
      if (!/^(?:React\.)?useMemo$/.test(callee)) return false;
    }
  }
  return false;
}

/** The numbers a style value can be, zero left out. */
function numbersIn(node) {
  if (ts.isNumericLiteral(node)) return Number(node.text) ? [node.text] : [];
  if (ts.isPrefixUnaryExpression(node)) return numbersIn(node.operand);
  if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node))
    return numbersIn(node.expression);
  if (ts.isConditionalExpression(node))
    return [...numbersIn(node.whenTrue), ...numbersIn(node.whenFalse)];
  if (
    ts.isBinaryExpression(node) &&
    /^(?:\+|-|\?\?|\|\|)$/.test(node.operatorToken.getText())
  )
    return [...numbersIn(node.left), ...numbersIn(node.right)];
  return [];
}

/** Every fault in a script: its rule, line and what was found. */
function scriptFaults(source, file = "x.tsx") {
  const faults = [];
  const tree = ts.createSourceFile(
    file,
    source,
    ts.ScriptTarget.Latest,
    true,
    file.endsWith(".ts") ? ts.ScriptKind.TS : ts.ScriptKind.TSX,
  );
  const add = (rule, node, what) =>
    faults.push({
      rule,
      line: tree.getLineAndCharacterOfPosition(node.getStart(tree)).line + 1,
      what,
    });

  const text = (node, value) => {
    for (const hex of value.match(HEX) || []) add("raw-color", node, hex);
    for (const fn of value.match(COLOR_FN) || []) add("raw-color", node, fn);
    // A lone plain word ("shadow", "border") is usually data, not a class.
    if (/^[a-z]+$/.test(value) && !inClassName(node)) return;
    for (const token of value.split(/\s+/))
      for (const rule of classFaults(token)) add(rule, node, token);
  };

  const visit = (node) => {
    if (ts.isTypeNode(node)) return;
    if (ts.isImportDeclaration(node)) {
      const from = node.moduleSpecifier.text;
      if (/^lucide(?:-|$)/.test(from)) add("lucide", node, from);
      if (from === "react-native") {
        for (const item of node.importClause?.namedBindings?.elements ?? []) {
          const name = (item.propertyName ?? item.name).text;
          if (name === "Modal") add("dialog", item, "Modal");
          if (name === "TouchableOpacity") add("motion", item, name);
        }
      }
      return;
    }
    if (ts.isCallExpression(node)) {
      const callee = node.expression.getText(tree);
      if (/^Alert\.\w+$/.test(callee)) add("dialog", node, callee);
      const called = callee.replace(/^(LayoutAnimation)\..*/, "$1");
      if (MOVES.test(called)) add("motion", node, callee);
    }
    if (ts.isJsxAttribute(node)) {
      const name = node.name.getText(tree);
      const value = node.initializer?.getText(tree) ?? "";
      if (name === "entering" || name === "exiting") add("motion", node, name);
      if (name === "animationType" && /fade/.test(value))
        add("motion", node, value);
    }
    if (ts.isPropertyAssignment(node)) {
      const key = nameOf(node.name);
      const value = node.initializer;
      if (key === "animated" && value.kind === ts.SyntaxKind.TrueKeyword)
        add("motion", node, "animated: true");
      if (key === "textTransform" && /uppercase/.test(value.getText(tree)))
        add("uppercase", node, "textTransform");
      if (LENGTH_KEY.test(key) || (BOX_KEY.test(key) && inStyle(node)))
        for (const n of numbersIn(value))
          add("raw-length", node, `${key} ${n}`);
      if (
        LINE_KEY.test(key) &&
        !/^(?:0|["'](?:transparent|none)["'])$/.test(value.getText(tree))
      )
        add("line", node, key);
      if (!ts.isComputedPropertyName(node.name)) {
        visit(value);
        return;
      }
    }
    if (ts.isStringLiteralLike(node)) text(node, node.text);
    else if (
      ts.isTemplateHead(node) ||
      ts.isTemplateMiddle(node) ||
      ts.isTemplateTail(node)
    )
      text(node, node.text);
    ts.forEachChild(node, visit);
  };
  visit(tree);
  return faults;
}

/** Whether a string goes straight to a className prop. */
function inClassName(node) {
  for (let n = node.parent; n; n = n.parent) {
    if (ts.isJsxAttribute(n)) return /className$/i.test(n.name.getText());
    if (ts.isCallExpression(n)) return false;
    // The test of a ? : or the left of a === is data.
    if (ts.isBinaryExpression(n) && /^[!=]==?$/.test(n.operatorToken.getText()))
      return false;
  }
  return false;
}

function walk(dir, out) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.tsx?$/.test(entry.name) && !entry.name.endsWith(".d.ts"))
      out.push(full);
  }
  return out;
}

/** Faults by file, for src and app under a folder. */
function scan(root = ROOT) {
  const byFile = {};
  const files = ["app", "src"].flatMap((dir) => walk(path.join(root, dir), []));
  for (const full of files.sort()) {
    const file = path.relative(root, full).split(path.sep).join("/");
    if (SKIP.some((prefix) => file.startsWith(prefix))) continue;
    const faults = scriptFaults(fs.readFileSync(full, "utf8"), file).filter(
      (fault) =>
        !(EXEMPT[fault.rule] ?? []).some((prefix) => file.startsWith(prefix)),
    );
    if (faults.length) byFile[file] = faults;
  }
  return byFile;
}

/** Counts per file and rule, sorted, as the baseline keeps them. */
function countsOf(byFile) {
  const counts = {};
  for (const file of Object.keys(byFile).sort()) {
    counts[file] = {};
    for (const rule of Object.keys(RULES)) {
      const n = byFile[file].filter((fault) => fault.rule === rule).length;
      if (n) counts[file][rule] = n;
    }
  }
  return counts;
}

/** One line per file and rule that went over the baseline. */
function problemsIn(byFile, baseline) {
  const problems = [];
  for (const [file, rules] of Object.entries(countsOf(byFile))) {
    for (const [rule, count] of Object.entries(rules)) {
      const allowed = baseline[file]?.[rule] ?? 0;
      if (count <= allowed) continue;
      const examples = byFile[file]
        .filter((fault) => fault.rule === rule)
        .slice(0, 5)
        .map((fault) => `line ${fault.line}: ${fault.what}`)
        .join(", ");
      problems.push(
        `${file}: ${count} x ${RULES[rule]}, ${allowed} allowed. ${examples}`,
      );
    }
  }
  return problems;
}

/** The whole check. Lower counts go back to the baseline file. */
function check({ root = ROOT, baselineFile = BASELINE, write = true } = {}) {
  const baseline = JSON.parse(fs.readFileSync(baselineFile, "utf8"));
  const byFile = scan(root);
  const problems = problemsIn(byFile, baseline);
  const next = JSON.stringify(countsOf(byFile), null, 2) + "\n";
  const shrunk =
    !problems.length && next !== JSON.stringify(baseline, null, 2) + "\n";
  if (shrunk && write) fs.writeFileSync(baselineFile, next);
  return { problems, shrunk };
}

function main() {
  if (process.argv.includes("--list")) {
    for (const [file, faults] of Object.entries(scan()))
      for (const f of faults)
        console.log(`${file}:${f.line} ${f.rule} ${f.what}`);
    return;
  }
  const { problems, shrunk } = check({ write: !process.env.CI });
  if (problems.length) {
    console.error(problems.join("\n"));
    console.error(
      "\nUI drift: use the theme tokens and the parts in src/ui. The baseline only goes down.",
    );
    process.exit(1);
  }
  console.log(
    shrunk
      ? "ui drift: ok, less than before. Commit scripts/ui-drift-baseline.json."
      : "ui drift: ok",
  );
}

if (require.main === module) main();

module.exports = {
  check,
  scan,
  countsOf,
  problemsIn,
  classFaults,
  scriptFaults,
  RULES,
};
