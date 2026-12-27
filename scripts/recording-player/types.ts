export type RecordingFormat = "asciicast" | "guacamole" | "text";

/** A place in the file a player can start from without what came before. */
export interface SeekPoint {
  /** Milliseconds since the recording started. */
  at: number;
  offset: number;
  /** Byte ranges to play first, for what the file only says once. */
  before?: [start: number, end: number][];
}

export interface RecordingIndex {
  /** The clock of a desktop recording at its first frame. */
  startMs: number;
  durationMs: number;
  sizeBytes: number;
  points: SeekPoint[];
}
