// Builds the page that plays session recordings into
// assets/recording/player.js.html. Run `npm run build:recording-player` after
// changing scripts/recording-player/. A test checks that the asset was built
// from the current source.

import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const sources = join(root, "scripts/recording-player");
const out = join(root, "assets/recording/player.js.html");

export function playerSourceHash() {
  const hash = createHash("sha256");
  for (const file of readdirSync(sources).sort()) {
    const source = readFileSync(join(sources, file), "utf8");
    hash.update(source.replace(/\r\n/g, "\n"));
  }
  return hash.digest("hex").slice(0, 16);
}

async function main() {
  const result = await build({
    entryPoints: [join(sources, "page.ts")],
    bundle: true,
    minify: true,
    format: "iife",
    target: ["es2019", "safari15"],
    write: false,
    legalComments: "none",
  });
  mkdirSync(dirname(out), { recursive: true });
  const code = result.outputFiles[0].text;
  writeFileSync(out, `/* termix-player ${playerSourceHash()} */\n${code}`);
  console.log(`wrote ${out} (${Math.round(code.length / 1024)} KB)`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await main();
}
