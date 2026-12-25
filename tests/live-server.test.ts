/**
 * Runs the API client against a real server. Skipped without these:
 * TERMIX_LIVE_URL, TERMIX_LIVE_KEY (an API key), and TERMIX_LIVE_FILES, host
 * ids like "ftp=20,webdav=158,smb=159:/share". It only touches a folder it
 * makes itself and removes again.
 */
import http from "node:http";
import https from "node:https";
import axios, { AxiosError, type AxiosAdapter } from "axios";
import { AccountClient } from "@/core/api/AccountClient";
import type { RemoteFilesProtocol } from "@/core/api/modules/files";
import { formBytes } from "@/core/api/send-file";
import { utf8Encode } from "@/core/db/bytes";
import { accountStorage } from "@/core/storage/kv";
import { resetStorage } from "./helpers/http";

const url = process.env.TERMIX_LIVE_URL;
const key = process.env.TERMIX_LIVE_KEY;
const files = (process.env.TERMIX_LIVE_FILES ?? "")
  .split(",")
  .filter(Boolean)
  .map((entry: string) => {
    const [protocol, target] = entry.split("=");
    const [host, root = ""] = target.split(":");
    return [protocol, Number(host), root] as [string, number, string];
  });
const live = url && key ? describe : describe.skip;

/** Jest has React Native's fetch, which needs a phone. */
function nodeFetch(target: string, init: any = {}): Promise<Response> {
  return new Promise((resolve, reject) => {
    const { request } = target.startsWith("https:") ? https : http;
    const req = request(
      target,
      {
        method: init.method ?? "GET",
        headers: {
          ...init.headers,
          // Node leaves the length off a DELETE.
          ...(init.body && { "Content-Length": Buffer.byteLength(init.body) }),
        },
      },
      (res) => {
        const parts: Buffer[] = [];
        res.on("data", (part: Buffer) => parts.push(part));
        res.on("end", () => {
          const bytes = Buffer.concat(parts);
          const status = res.statusCode ?? 0;
          resolve({
            ok: status >= 200 && status < 300,
            status,
            headers: { get: (name: string) => res.headers[name.toLowerCase()] },
            text: async () => bytes.toString(),
            json: async () => JSON.parse(bytes.toString()),
            arrayBuffer: async () => new Uint8Array(bytes).buffer,
          } as unknown as Response);
        });
      },
    );
    req.on("error", reject);
    if (init.body) req.write(init.body);
    req.end();
  });
}

const adapter: AxiosAdapter = async (config) => {
  const res = await nodeFetch(axios.getUri(config), {
    method: config.method?.toUpperCase(),
    headers: JSON.parse(JSON.stringify(config.headers)),
    body: config.data,
  });
  const text = config.responseType === "arraybuffer" ? "" : await res.text();
  let data: unknown = text;
  try {
    data = JSON.parse(text);
  } catch {
    // Plain text.
  }
  if (config.responseType === "arraybuffer") data = await res.arrayBuffer();
  const response = {
    data,
    status: res.status,
    statusText: "",
    headers: {},
    config,
  };
  if (res.ok) return response;
  throw new AxiosError(
    `${config.url} ${res.status} ${text}`,
    undefined,
    config,
    null,
    response,
  );
};

async function client() {
  global.fetch = nodeFetch as typeof fetch;
  axios.defaults.adapter = adapter;
  await resetStorage();
  const c = new AccountClient({
    accountId: "live",
    serverUrl: url!,
    storage: accountStorage("live"),
  });
  await c.storage.data.set("apiGeneration", "plugin");
  await c.load();
  await c.setToken(key!);
  return c;
}

live("a real server", () => {
  jest.setTimeout(30_000);

  test.each<[string, number, string]>(files.length ? files : [["none", 0, ""]])(
    "files over %s",
    async (protocol, hostId, root) => {
      if (protocol === "none") return;
      const c = await client();
      const api = c.api.files.remote(protocol as RemoteFilesProtocol);
      const session = `live-${protocol}-${Date.now()}`;
      const name = `termix-phone-${Date.now()}`;
      const dir = `${root}/${name}`;
      await api.connectRemote(session, hostId);
      try {
        await api.createSSHFolder(session, root || "/", name);
        await api.writeSSHFile(session, `${dir}/a.txt`, "hello phone");
        expect((await api.readSSHFile(session, `${dir}/a.txt`)).content).toBe(
          "hello phone",
        );
        const form = formBytes(
          { sessionId: session, path: dir, fileName: "sent.bin" },
          utf8Encode("sent from the phone"),
        );
        const sent = await fetch(api.streamUrl("uploadFileStream"), {
          method: "POST",
          headers: { ...c.requestHeaders(), "Content-Type": form.contentType },
          body: form.body as unknown as BodyInit,
        });
        expect([sent.status, await sent.text()]).toEqual([
          200,
          expect.anything(),
        ]);
        await api.renameSSHItem(session, `${dir}/a.txt`, "b.txt");
        const { files: listed } = await api.listSSHFiles(session, dir);
        expect(listed.map((file) => file.name).sort()).toEqual([
          "b.txt",
          "sent.bin",
        ]);
        const got = await api.downloadStream(session, `${dir}/b.txt`, 0);
        expect(await got.text()).toBe("hello phone");
        await api.deleteSSHItem(session, `${dir}/b.txt`, false);
        await api.deleteSSHItem(session, `${dir}/sent.bin`, false);
      } finally {
        await api.deleteSSHItem(session, dir, true).catch(() => {});
        await api.disconnectSSH(session);
      }
    },
  );

  test("recordings", async () => {
    const { recordings } = (await client()).api;
    const { recordings: all } = await recordings.list({});
    const one = all.find((each) => each.endedAt && each.sizeBytes);
    if (!one) return;
    expect((await recordings.get(one.id)).id).toBe(one.id);
    const index = await recordings.index(one.id);
    expect(index.durationMs).toBeGreaterThan(0);
    const end = Math.min(1000, index.sizeBytes);
    expect(await recordings.read(one.id, 0, end)).toHaveLength(end);
    const some = await recordings.list({ protocol: one.protocol });
    expect(new Set(some.recordings.map((each) => each.protocol))).toEqual(
      new Set([one.protocol]),
    );
  });
});
