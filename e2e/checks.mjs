// What each flow needs before it runs and what it must have left behind, on
// the server or in a screenshot.
import { Buffer } from "node:buffer";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { inflateSync } from "node:zlib";

// Keep in step with BLOCKS in world/vnc-server.mjs.
const COLORS = [
  [255, 0, 255],
  [0, 255, 0],
  [0, 0, 255],
  [255, 255, 0],
];

/** Pixels of an 8 bit, not interlaced RGB or RGBA PNG. */
export function readPng(data) {
  let width = 0;
  let height = 0;
  let channels = 0;
  const parts = [];
  for (let at = 8; at < data.length;) {
    const length = data.readUInt32BE(at);
    const type = data.toString("latin1", at + 4, at + 8);
    const body = data.subarray(at + 8, at + 8 + length);
    if (type === "IHDR") {
      width = body.readUInt32BE(0);
      height = body.readUInt32BE(4);
      channels = body[9] === 6 ? 4 : body[9] === 2 ? 3 : 0;
      if (body[8] !== 8 || !channels || body[12]) {
        throw new Error("Unsupported screenshot format");
      }
    }
    if (type === "IDAT") parts.push(body);
    at += length + 12;
  }
  const raw = inflateSync(Buffer.concat(parts));
  const stride = width * channels;
  const pixels = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const left = x >= channels ? pixels[y * stride + x - channels] : 0;
      const up = y ? pixels[(y - 1) * stride + x] : 0;
      const corner =
        y && x >= channels ? pixels[(y - 1) * stride + x - channels] : 0;
      let add = 0;
      if (filter === 1) add = left;
      else if (filter === 2) add = up;
      else if (filter === 3) add = (left + up) >> 1;
      else if (filter === 4) {
        const p = left + up - corner;
        const pa = Math.abs(p - left);
        const pb = Math.abs(p - up);
        const pc = Math.abs(p - corner);
        add = pa <= pb && pa <= pc ? left : pb <= pc ? up : corner;
      }
      pixels[y * stride + x] = (raw[y * (stride + 1) + 1 + x] + add) & 255;
    }
  }
  return { width, height, channels, pixels };
}

/** The share of a screenshot each test color takes. */
export function colorShares({ width, height, channels, pixels }) {
  const counts = COLORS.map(() => 0);
  for (let i = 0; i < width * height; i++) {
    const at = i * channels;
    const match = COLORS.findIndex((color) =>
      color.every((c, k) => Math.abs(pixels[at + k] - c) < 40),
    );
    if (match >= 0) counts[match]++;
  }
  return counts.map((n) => n / (width * height));
}

function find(dir, name) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const at = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const found = find(at, name);
      if (found) return found;
    } else if (entry.name === name) return at;
  }
  return null;
}

function expect(ok, message) {
  if (!ok) throw new Error(message);
}

/** Runs a shell line on the SSH target and returns what it printed. */
export function onTarget(line) {
  const [command, ...args] = (process.env.E2E_TARGET_SHELL ?? "sh -c").split(
    " ",
  );
  return execFileSync(command, [...args, line], { encoding: "utf8" }).trim();
}

export function home() {
  return process.env.E2E_TARGET_HOME ?? "/home/pw";
}

/** Makes a file the SSH user owns, so the app can rename it. */
function seedFile(name, text) {
  onTarget(
    `printf %s '${text}' > '${home()}/${name}' && chmod 666 '${home()}/${name}'`,
  );
}

const content = (name) =>
  onTarget(`cat '${home()}/${name}' 2>/dev/null || true`);

export const flows = {
  "local-terminal": {
    before: () => onTarget(`rm -f '${home()}/e2e-local.txt'`),
    after: () =>
      expect(
        content("e2e-local.txt") === "local-42",
        "The command typed in the terminal did not run on the host",
      ),
  },
  files: {
    before: (device) => {
      onTarget(`rm -rf '${home()}'/e2e-*`);
      seedFile("e2e-download.txt", "downloaded from the server");
      seedFile("e2e-rename.txt", "renamed on the server");
      device.putUpload("e2e-upload.txt", "uploaded from the phone");
    },
    after: (device) => {
      expect(
        content("e2e-renamed.txt") === "renamed on the server" &&
          content("e2e-rename.txt") === "",
        "The rename did not happen on the server",
      );
      expect(
        content("e2e-upload.txt") === "uploaded from the phone",
        "The uploaded file is not on the server",
      );
      expect(
        device.readDownload("Local box", "e2e-download.txt") ===
          "downloaded from the server",
        "The downloaded file is not on the phone",
      );
    },
  },
  vnc: {
    after: (_device, output) => {
      const shot = existsSync(output) && find(output, "vnc.png");
      expect(shot, "No remote desktop screenshot was taken");
      const shares = colorShares(readPng(readFileSync(shot)));
      expect(
        shares.every((share) => share > 0.01),
        `The remote screen is not shown (color shares ${shares
          .map((s) => s.toFixed(3))
          .join(", ")})`,
      );
    },
  },
  restart: {
    before: () => onTarget(`rm -f '${home()}/e2e-turned.txt'`),
    after: () =>
      expect(
        content("e2e-turned.txt") === "turned-43",
        "The command typed after the restart did not run on the host",
      ),
  },
  "app-lock": {},
  server: {
    before: () => onTarget(`rm -f '${home()}/e2e-server.txt'`),
    after: () =>
      expect(
        content("e2e-server.txt") === "server-42",
        "The command typed through the server did not run on the host",
      ),
  },
};
