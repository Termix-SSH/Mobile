#!/usr/bin/env node
/**
 * Copies core's theme tokens and presets into src/constants/core-tokens.json,
 * and writes the light and dark start values in global.css from them. With
 * --check it only fails when the app's copy differs from core.
 *
 *   node scripts/sync-theme-tokens.cjs [--from ../Termix] [--check]
 */
const fs = require("node:fs");
const path = require("node:path");
const prettier = require("prettier");
const { loadTs } = require("./load-ts.cjs");

const ROOT = path.join(__dirname, "..");
const COPY = path.join(ROOT, "src", "constants", "core-tokens.json");
const CSS = path.join(ROOT, "global.css");

function arg(name) {
  const index = process.argv.indexOf(`--${name}`);
  return index > 0 ? process.argv[index + 1] : undefined;
}

/** Everything the app takes from core, read from a core checkout. */
function readCore(core) {
  const ui = path.join(core, "src", "ui");
  const load = (file) => loadTs(path.join(ui, file), ui);
  const { TOKENS, TOKEN_ALIASES } = load("theme/tokens.ts");
  const { THEME_FORMAT, THEME_FILE_MAX_BYTES, resolveTokens } = load(
    "theme/theme-file.ts",
  );
  const { THEME_PRESETS } = load("theme/presets.ts");
  const { TEXT_PAIRS } = load("theme/contrast.ts");
  const { FRAME_THEME_TOKENS } = load(
    "plugin-host/frames/frame-theme-tokens.ts",
  );
  return {
    themeFormat: THEME_FORMAT,
    themeMaxBytes: THEME_FILE_MAX_BYTES,
    tokens: TOKENS,
    aliases: TOKEN_ALIASES,
    presets: THEME_PRESETS.map(({ id, theme, terminal }) => ({
      id,
      name: theme.name,
      base: theme.base,
      terminal,
      tokens: resolveTokens(theme.base, "normal", theme.tokens),
    })),
    textPairs: TEXT_PAIRS,
    frameTokens: FRAME_THEME_TOKENS,
  };
}

/** The :root and .dark blocks global.css starts from. */
function cssBlocks() {
  const src = path.join(ROOT, "src");
  const { baseVars } = loadTs(path.join(src, "constants/theme-tokens.ts"), src);
  const block = (selector, vars) =>
    `${selector} {\n${Object.entries(vars)
      .map(([name, value]) => `  ${name}: ${value};\n`)
      .join("")}}\n`;
  return `${block(":root", baseVars("light"))}\n${block(".dark", baseVars("dark"))}`;
}

const START = "/* theme:start */\n";
const END = "/* theme:end */\n";

/** global.css with its theme blocks made from the app's copy of the tokens. */
function renderCss(css) {
  const start = css.indexOf(START);
  const end = css.indexOf(END);
  if (start < 0 || end < start)
    throw new Error("global.css has no theme:start and theme:end marks");
  return css.slice(0, start + START.length) + cssBlocks() + css.slice(end);
}

module.exports = { readCore, renderCss };

async function main() {
  const core = path.resolve(arg("from") ?? path.join(ROOT, "..", "Termix"));
  const next = await prettier.format(JSON.stringify(readCore(core)), {
    parser: "json",
  });
  if (process.argv.includes("--check")) {
    if (fs.readFileSync(COPY, "utf8") !== next) {
      console.error(
        "src/constants/core-tokens.json differs from core's. Run npm run sync:theme-tokens.",
      );
      process.exit(1);
    }
    console.log("core-tokens.json matches core");
    return;
  }
  fs.writeFileSync(COPY, next);
  fs.writeFileSync(CSS, renderCss(fs.readFileSync(CSS, "utf8")));
  console.log(`copied the theme tokens from ${core}`);
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
