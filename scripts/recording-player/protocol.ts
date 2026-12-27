import type { RecordingFormat, RecordingIndex } from "./types";

/** What the page needs to know to play one recording. */
export interface OpenRecording {
  format: RecordingFormat | null;
  index: RecordingIndex;
  speed: number;
  skipIdle: boolean;
  /** xterm options, for a terminal recording. */
  look: {
    fontFamily: string;
    fontSize: number;
    theme: Record<string, string>;
  };
}

/** What the app tells the page. */
export type ToPage =
  | ({ type: "open" } & OpenRecording)
  /** The bytes of a read as base64, or null when they could not be read. */
  | { type: "bytes"; id: number; data: string | null }
  | { type: "play" }
  | { type: "pause" }
  | { type: "seek"; position: number }
  | { type: "speed"; speed: number }
  | { type: "skipIdle"; skipIdle: boolean };

/** Where the player is, about ten times a second while playing. */
export interface PlayerState {
  position: number;
  playing: boolean;
  seeking: boolean;
  ended: boolean;
  failed: boolean;
}

/** What the page tells the app. */
export type FromPage =
  | { type: "ready" }
  | { type: "read"; id: number; start: number; end: number }
  | ({ type: "state" } & PlayerState)
  | { type: "unsupported" };
