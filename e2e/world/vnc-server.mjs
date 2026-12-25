// A tiny VNC server for the end to end tests: no password, and a screen of
// four solid color blocks the test can find in a screenshot. Works on Linux
// and macOS with plain Node.
import { Buffer } from "node:buffer";
import net from "node:net";

const WIDTH = 800;
const HEIGHT = 600;
// Keep in step with COLORS in ../checks.mjs.
const BLOCKS = [
  [255, 0, 255],
  [0, 255, 0],
  [0, 0, 255],
  [255, 255, 0],
];

const port = Number(process.env.VNC_PORT || 5900);

const PIXEL_FORMAT = Buffer.from([
  32, 24, 0, 1, 0, 255, 0, 255, 0, 255, 16, 8, 0, 0, 0, 0,
]);

function readFormat(buf) {
  return {
    bytes: buf.readUInt8(0) / 8,
    bigEndian: buf.readUInt8(2) !== 0,
    max: [buf.readUInt16BE(4), buf.readUInt16BE(6), buf.readUInt16BE(8)],
    shift: [buf.readUInt8(10), buf.readUInt8(11), buf.readUInt8(12)],
  };
}

function frame(format) {
  const pixels = BLOCKS.map((rgb) => {
    let value = 0;
    rgb.forEach((c, i) => {
      value += Math.round((c * format.max[i]) / 255) * 2 ** format.shift[i];
    });
    const out = Buffer.alloc(format.bytes);
    for (let i = 0; i < format.bytes; i++) {
      const at = format.bigEndian ? format.bytes - 1 - i : i;
      out[at] = Math.floor(value / 256 ** i) % 256;
    }
    return out;
  });
  const row = (left, right) =>
    Buffer.concat([
      Buffer.alloc((WIDTH / 2) * format.bytes, pixels[left]),
      Buffer.alloc((WIDTH / 2) * format.bytes, pixels[right]),
    ]);
  const top = row(0, 1);
  const bottom = row(2, 3);
  const rows = [];
  for (let y = 0; y < HEIGHT; y++) rows.push(y < HEIGHT / 2 ? top : bottom);

  const header = Buffer.alloc(16);
  header.writeUInt8(0, 0); // FramebufferUpdate
  header.writeUInt16BE(1, 2); // one rectangle
  header.writeUInt16BE(WIDTH, 8);
  header.writeUInt16BE(HEIGHT, 10);
  header.writeInt32BE(0, 12); // raw
  return Buffer.concat([header, ...rows]);
}

/** Bytes a client message takes, or null when more are needed to know. */
function messageLength(buf) {
  switch (buf[0]) {
    case 0:
      return 20; // SetPixelFormat
    case 2:
      return buf.length < 4 ? null : 4 + 4 * buf.readUInt16BE(2);
    case 3:
      return 10; // FramebufferUpdateRequest
    case 4:
      return 8; // KeyEvent
    case 5:
      return 6; // PointerEvent
    case 6:
      return buf.length < 8 ? null : 8 + buf.readUInt32BE(4);
    default:
      return -1;
  }
}

net
  .createServer((socket) => {
    let buf = Buffer.alloc(0);
    let state = "version";
    let format = readFormat(PIXEL_FORMAT);
    socket.on("error", () => socket.destroy());
    socket.write("RFB 003.008\n");
    socket.on("data", (data) => {
      buf = Buffer.concat([buf, data]);
      for (;;) {
        if (state === "version") {
          if (buf.length < 12) return;
          buf = buf.subarray(12);
          socket.write(Buffer.from([1, 1])); // one security type: none
          state = "security";
        } else if (state === "security") {
          if (buf.length < 1) return;
          buf = buf.subarray(1);
          socket.write(Buffer.alloc(4)); // SecurityResult OK
          state = "init";
        } else if (state === "init") {
          if (buf.length < 1) return;
          buf = buf.subarray(1);
          const name = Buffer.from("e2e");
          const init = Buffer.alloc(24);
          init.writeUInt16BE(WIDTH, 0);
          init.writeUInt16BE(HEIGHT, 2);
          PIXEL_FORMAT.copy(init, 4);
          init.writeUInt32BE(name.length, 20);
          socket.write(Buffer.concat([init, name]));
          console.log("client connected");
          state = "ready";
        } else {
          if (!buf.length) return;
          const length = messageLength(buf);
          if (length === -1) return socket.destroy();
          if (length === null || buf.length < length) return;
          if (buf[0] === 0) format = readFormat(buf.subarray(4, 20));
          // A full picture when asked for one; nothing ever changes after.
          if (buf[0] === 3 && buf[1] === 0) socket.write(frame(format));
          buf = buf.subarray(length);
        }
      }
    });
  })
  .listen(port, "0.0.0.0", () => console.log(`VNC on ${port}`));
