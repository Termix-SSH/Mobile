import { nativeStreamResponse } from "../native-adapter";
import { ApiError } from "../errors";
import type { AccountClient } from "../AccountClient";
import { t } from "@/i18n";
import type {
  RecordingFormat,
  RecordingIndex,
} from "../../../../scripts/recording-player/types";

export type { RecordingFormat, RecordingIndex };

/** One session recording as the server lists it (Termix 27.1+). */
export interface Recording {
  id: number;
  hostId: number | null;
  username: string | null;
  target: string | null;
  startedAt: string;
  endedAt: string | null;
  /** In seconds. */
  duration: number | null;
  protocol: string;
  format: RecordingFormat | null;
  hold: boolean;
  sizeBytes: number | null;
}

export interface RecordingFilters {
  /** Everyone's, for people who may audit. */
  everyone?: boolean;
  hostId?: number;
  protocol?: string;
  from?: string;
  search?: string;
  offset?: number;
}

export const RECORDINGS_PAGE = 50;

const BASE = "/plugin-api/session-recording";

export function createRecordingsApi(c: AccountClient) {
  async function list(
    filters: RecordingFilters,
  ): Promise<{ recordings: Recording[]; total: number }> {
    const { everyone, ...rest } = filters;
    try {
      const { data } = await c.http.auth.get(BASE, {
        params: {
          ...rest,
          scope: everyone ? "all" : "own",
          limit: RECORDINGS_PAGE,
        },
      });
      return { recordings: data.logs ?? [], total: data.total ?? 0 };
    } catch (error) {
      c.fail(error, "load recordings");
    }
  }

  async function get(id: number): Promise<Recording> {
    try {
      return (await c.http.auth.get(`${BASE}/${id}`)).data.log;
    } catch (error) {
      c.fail(error, "load the recording");
    }
  }

  async function index(id: number): Promise<RecordingIndex> {
    try {
      return (await c.http.auth.get(`${BASE}/${id}/index`)).data;
    } catch (error) {
      c.fail(error, "load the recording");
    }
  }

  /** The bytes from `start` up to `end`. They are only ever held in memory. */
  async function read(
    id: number,
    start: number,
    end: number,
    signal?: AbortSignal,
  ): Promise<Uint8Array> {
    const url = `${c.rootBase()}${BASE}/${id}/content`;
    const headers = {
      ...c.requestHeaders(),
      Range: `bytes=${start}-${end - 1}`,
    };
    // iOS sends a client certificate only from the native module.
    const response = c.usesNativeNetwork()
      ? await nativeStreamResponse({ url, method: "GET", headers }, signal)
      : await fetch(url, { headers, signal });
    if (response.status !== 206) {
      throw new ApiError(
        t("sessionRecording.player.loadFailed"),
        response.status,
      );
    }
    return c.usesNativeNetwork()
      ? readAll(response, end - start)
      : new Uint8Array(await response.arrayBuffer());
  }

  return { list, get, index, read };
}

/** The native stream has no arrayBuffer. */
async function readAll(response: Response, size: number): Promise<Uint8Array> {
  const reader = response.body!.getReader();
  const bytes = new Uint8Array(size);
  let at = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return bytes.subarray(0, at);
    bytes.set(value.subarray(0, size - at), at);
    at = Math.min(size, at + value.length);
  }
}

export type RecordingsApi = ReturnType<typeof createRecordingsApi>;
