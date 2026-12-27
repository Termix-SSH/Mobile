import type { AccountClient } from "@/core/api/AccountClient";
import type { Recording } from "@/core/api/modules/recordings";
import { utf8Encode } from "@/core/db/bytes";

// Recordings for store and preview builds with no server.

const START = Date.parse("2026-12-20T15:30:00Z");

const recording = (
  id: number,
  target: string,
  protocol: string,
  duration: number,
  extra: Partial<Recording> = {},
): Recording => ({
  id,
  hostId: id,
  username: "admin",
  target,
  startedAt: new Date(START - id * 5_400_000).toISOString(),
  endedAt: new Date(START - id * 5_400_000 + duration * 1000).toISOString(),
  duration,
  protocol,
  format: protocol === "ssh" ? "asciicast" : "guacamole",
  hold: false,
  sizeBytes: duration * 900,
  ...extra,
});

const RECORDINGS: Recording[] = [
  recording(1, "web-01", "ssh", 12, { endedAt: null }),
  recording(2, "nas", "ssh", 645),
  recording(3, "win-01", "rdp", 1810, { hold: true, username: "maria" }),
  recording(4, "db-01", "ssh", 92, { username: "maria" }),
  recording(5, "desk", "vnc", 305),
];

const LINES = [
  "\x1b[32madmin@web-01\x1b[0m:\x1b[34m~\x1b[0m$ uptime\r\n",
  " 15:30:02 up 41 days,  3:12,  1 user,  load average: 0.08, 0.04, 0.01\r\n",
  "\x1b[32madmin@web-01\x1b[0m:\x1b[34m~\x1b[0m$ df -h /\r\n",
  "Filesystem      Size  Used Avail Use% Mounted on\r\n",
  "/dev/sda1        40G   18G   21G  47% /\r\n",
  "\x1b[32madmin@web-01\x1b[0m:\x1b[34m~\x1b[0m$ ",
];
const CAST = utf8Encode(
  [
    { version: 2, width: 80, height: 24 },
    ...LINES.map((text, i) => [i * 0.2, "o", text]),
  ]
    .map((row) => JSON.stringify(row))
    .join("\n") + "\n",
);

export const showcaseRecordingsClient = {
  accountId: "showcase",
  api: {
    recordings: {
      list: async () => ({ recordings: RECORDINGS, total: RECORDINGS.length }),
      get: async (id: number) => RECORDINGS.find((each) => each.id === id),
      index: async () => ({
        startMs: 0,
        durationMs: 12_000,
        sizeBytes: CAST.length,
        points: [],
      }),
      read: async (_id: number, start: number, end: number) =>
        CAST.slice(start, end),
    },
  },
} as unknown as AccountClient;
