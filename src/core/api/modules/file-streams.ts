import type { AccountClient } from "../AccountClient";
import { toPluginPath } from "../compat/api-compat";
import { ApiError } from "../errors";
import { sendFile } from "../send-file";
import { nativeStreamResponse, toFetchResponse } from "../native-adapter";
import { toBase64 } from "@/core/db/bytes";
import { nativeRequest } from "@/modules/termix-net";
import { t } from "@/i18n";

type Answer = { error?: string };

/** The file manager routes that move raw bytes, for transfers that can resume. */
export function createFileStreams(
  c: AccountClient,
  protocol?: "ftp" | "webdav" | "smb",
) {
  /** Full URL of a file manager route that streams a body. */
  function streamUrl(route: string): string {
    const path = `/ssh/file_manager/ssh/${protocol ? `${protocol}/` : ""}${route}`;
    return c.apiGeneration === "plugin"
      ? `${c.rootBase()}${toPluginPath(path)}`
      : c.apiUrl(path);
  }

  /** Streams a file from `offset` on. A 206 means the server resumed, a 200 sends it all. */
  async function downloadStream(
    sessionId: string,
    path: string,
    offset: number,
    signal?: AbortSignal,
  ): Promise<Response> {
    const headers: Record<string, string> = {
      ...c.requestHeaders(),
      "Content-Type": "application/json",
    };
    if (offset > 0) headers.Range = `bytes=${offset}-`;
    const body = JSON.stringify({ sessionId, path });
    // iOS sends a client certificate only from the native module.
    const response = c.usesNativeNetwork()
      ? await nativeStreamResponse(
          {
            url: streamUrl("downloadFileStream"),
            method: "POST",
            headers,
            body,
          },
          signal,
        )
      : await fetch(streamUrl("downloadFileStream"), {
          method: "POST",
          headers,
          body,
          signal,
        });
    if (!response.ok) await failStream(response, "download file");
    return response;
  }

  /** Writes one raw chunk at `offset`. Returns where the next chunk starts. */
  async function uploadChunk(
    sessionId: string,
    dir: string,
    fileName: string,
    offset: number,
    totalSize: number,
    bytes: Uint8Array,
    signal?: AbortSignal,
  ): Promise<{ nextOffset: number; complete: boolean }> {
    const query = new URLSearchParams({
      sessionId,
      path: dir,
      fileName,
      offset: String(offset),
      totalSize: String(totalSize),
    });
    const url = `${streamUrl("uploadFileChunk")}?${query.toString()}`;
    const headers = {
      ...c.requestHeaders(),
      "Content-Type": "application/octet-stream",
    };
    const response = c.usesNativeNetwork()
      ? toFetchResponse(
          await nativeRequest({
            url,
            method: "POST",
            headers,
            bodyBase64: toBase64(bytes),
            timeoutMs: 120000,
          }),
        )
      : await fetch(url, {
          method: "POST",
          headers,
          // expo/fetch sends typed arrays as is; the DOM types just don't list them.
          body: bytes as unknown as BodyInit,
          signal,
        });
    if (!response.ok) await failStream(response, "upload file");
    const data = (await response.json()) as {
      nextOffset?: number;
      complete?: boolean;
    };
    return {
      nextOffset: data.nextOffset ?? offset + bytes.length,
      complete: data.complete ?? offset + bytes.length >= totalSize,
    };
  }

  async function failStream(
    response: Response,
    operation: string,
  ): Promise<never> {
    const data = (await response.json().catch(() => null)) as Answer | null;
    fail(response.status, data, operation);
  }

  function fail(status: number, data: Answer | null, operation: string): never {
    throw new ApiError(
      data?.error ?? t("api.modules.files.couldNot", { operation, status }),
      status,
      status === 416 ? "RANGE_NOT_SATISFIABLE" : undefined,
    );
  }

  /** Sends a whole file in one form, for protocols that take no chunks. */
  async function uploadWhole(
    sessionId: string,
    dir: string,
    fileName: string,
    localPath: string,
    options: {
      onProgress?: (done: number, total: number) => void;
      signal?: AbortSignal;
    } = {},
  ): Promise<void> {
    const response = await sendFile({
      url: streamUrl("uploadFileStream"),
      headers: { ...c.requestHeaders() },
      // The server reads the fields before the file, so they go first.
      fields: { sessionId, path: dir, fileName },
      localPath,
      native: c.usesNativeNetwork(),
      ...options,
    });
    if (response.status >= 200 && response.status < 300) return;
    let data: Answer | null = null;
    try {
      data = JSON.parse(response.body) as Answer;
    } catch {
      // Not JSON, keep the status alone.
    }
    fail(response.status, data, "upload file");
  }

  return { streamUrl, downloadStream, uploadChunk, uploadWhole };
}
