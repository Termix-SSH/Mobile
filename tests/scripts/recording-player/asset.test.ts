import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = path.join(__dirname, "../../..");
const asset = fs.readFileSync(
  path.join(root, "assets/recording/player.js.html"),
  "utf8",
);

// Same as playerSourceHash() in scripts/build-recording-player.mjs.
function sourceHash() {
  const dir = path.join(root, "scripts/recording-player");
  const hash = createHash("sha256");
  for (const file of fs.readdirSync(dir).sort()) {
    const source = fs.readFileSync(path.join(dir, file), "utf8");
    hash.update(source.replace(/\r\n/g, "\n"));
  }
  return hash.digest("hex").slice(0, 16);
}

test("the player was built from the current source (npm run build:recording-player)", () => {
  expect(asset.slice(0, asset.indexOf("\n"))).toBe(
    `/* termix-player ${sourceHash()} */`,
  );
});

test("the player loads nothing from the network", () => {
  expect(asset).not.toMatch(/fetch\(|XMLHttpRequest|https?:\/\//);
});
