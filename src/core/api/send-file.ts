import { Platform } from "react-native";
import { File, UploadType } from "expo-file-system";
import { AppError } from "@/core/errors";
import { toBase64, utf8Encode } from "@/core/db/bytes";
import { nativeRequest } from "@/modules/termix-net";
import { deviceWord } from "@/utils/device-word";
import { t } from "@/i18n";

/** The most a pinned or certificate request on iOS sends, since it holds the file in memory. */
export const NATIVE_FORM_LIMIT = 100 * 1024 * 1024;

export interface SendFileRequest {
  url: string;
  headers: Record<string, string>;
  fields: Record<string, string>;
  /** Without file://. */
  localPath: string;
  /** The request has to go through the native module (iOS certificates and pins). */
  native: boolean;
  onProgress?: (done: number, total: number) => void;
  signal?: AbortSignal;
}

export interface SendFileResponse {
  status: number;
  body: string;
}

const cancelled = () =>
  new AppError(t("fileManager.backend.relay.cancelled"), "CANCELLED");

/** Posts one phone file as a form, read from disk where the platform can. */
export async function sendFile(
  request: SendFileRequest,
): Promise<SendFileResponse> {
  if (request.signal?.aborted) throw cancelled();
  if (request.native) return sendNative(request);
  return Platform.OS === "ios" ? sendTask(request) : sendXhr(request);
}

const fileUri = (path: string) =>
  path.startsWith("file://") ? path : `file://${path}`;

/** iOS: React Native would read the whole file into memory, this task doesn't. */
async function sendTask(request: SendFileRequest): Promise<SendFileResponse> {
  const { url, headers, fields, localPath, onProgress, signal } = request;
  const file = new File(fileUri(localPath));
  try {
    const result = await file
      .createUploadTask(url, {
        httpMethod: "POST",
        uploadType: UploadType.MULTIPART,
        fieldName: "file",
        mimeType: "application/octet-stream",
        parameters: fields,
        headers,
        sessionType: "foreground",
        signal,
        onProgress: ({ bytesSent, totalBytes }) =>
          onProgress?.(bytesSent, totalBytes),
      })
      .uploadAsync();
    return { status: result.status, body: result.body };
  } catch (error) {
    if (signal?.aborted) throw cancelled();
    throw error;
  }
}

/** Android: the app's own HTTP client, which checks pins and certificates. */
function sendXhr(request: SendFileRequest): Promise<SendFileResponse> {
  const { url, headers, fields, localPath, onProgress, signal } = request;
  return new Promise((resolve, reject) => {
    const form = new FormData();
    for (const [key, value] of Object.entries(fields)) form.append(key, value);
    // React Native reads a part with a uri from disk.
    form.append("file", {
      uri: fileUri(localPath),
      name: fields.fileName,
      type: "application/octet-stream",
    } as unknown as Blob);
    const xhr = new XMLHttpRequest();
    const abort = () => xhr.abort();
    const done = () => signal?.removeEventListener("abort", abort);
    signal?.addEventListener("abort", abort);
    xhr.open("POST", url);
    for (const [key, value] of Object.entries(headers)) {
      if (key.toLowerCase() !== "content-type")
        xhr.setRequestHeader(key, value);
    }
    xhr.upload.onprogress = (e) => onProgress?.(e.loaded, e.total);
    xhr.onload = () => {
      done();
      resolve({ status: xhr.status, body: xhr.responseText });
    };
    xhr.onabort = () => {
      done();
      reject(cancelled());
    };
    xhr.onerror = () => {
      done();
      reject(
        signal?.aborted
          ? cancelled()
          : new AppError(
              t("api.errors.networkErrorPleaseCheckYour"),
              "NETWORK",
            ),
      );
    };
    xhr.send(form);
  });
}

/** The form as bytes: the fields, then the file. */
export function formBytes(
  fields: Record<string, string>,
  file: Uint8Array,
  boundary = `termix${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`,
): { contentType: string; body: Uint8Array } {
  const name = (fields.fileName ?? "file").replace(/["\r\n]/g, "_");
  let head = "";
  for (const [key, value] of Object.entries(fields)) {
    head += `--${boundary}\r\nContent-Disposition: form-data; name="${key}"\r\n\r\n${value}\r\n`;
  }
  head += `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${name}"\r\nContent-Type: application/octet-stream\r\n\r\n`;
  const start = utf8Encode(head);
  const end = utf8Encode(`\r\n--${boundary}--\r\n`);
  const body = new Uint8Array(start.length + file.length + end.length);
  body.set(start);
  body.set(file, start.length);
  body.set(end, start.length + file.length);
  return { contentType: `multipart/form-data; boundary=${boundary}`, body };
}

async function sendNative(request: SendFileRequest): Promise<SendFileResponse> {
  const { url, headers, fields, localPath, onProgress, signal } = request;
  const file = new File(fileUri(localPath));
  if (file.size > NATIVE_FORM_LIMIT) {
    throw new AppError(
      t("api.sendFile.tooBigForThisServer", {
        deviceWord,
        size: String(NATIVE_FORM_LIMIT / 1024 / 1024),
      }),
      "TOO_BIG",
    );
  }
  const form = formBytes(fields, await file.bytes());
  const response = await nativeRequest({
    url,
    method: "POST",
    headers: { ...headers, "Content-Type": form.contentType },
    bodyBase64: toBase64(form.body),
    timeoutMs: 10 * 60 * 1000,
  });
  if (signal?.aborted) throw cancelled();
  onProgress?.(file.size, file.size);
  return { status: response.status, body: response.body };
}
