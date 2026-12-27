import { AccountClient } from "@/core/api/AccountClient";
import { accountStorage } from "@/core/storage/kv";
import { fakeServer, resetStorage } from "../../../helpers/http";

const realFetch = global.fetch;
beforeEach(resetStorage);
afterEach(() => {
  global.fetch = realFetch;
});

async function client() {
  const c = new AccountClient({
    accountId: "a",
    serverUrl: "https://termix.example/base/",
    storage: accountStorage("a"),
  });
  await c.storage.data.set("apiGeneration", "plugin");
  await c.load();
  await c.setToken("tok");
  return c;
}

test("lists with the filters and whose recordings", async () => {
  const seen = fakeServer(() => ({ data: { logs: [{ id: 4 }], total: 9 } }));
  const { recordings } = (await client()).api;
  expect(
    await recordings.list({ everyone: true, protocol: "ssh", offset: 50 }),
  ).toEqual({ recordings: [{ id: 4 }], total: 9 });
  await recordings.list({});
  expect(seen[0].url).toBe(
    "https://termix.example/base/plugin-api/session-recording",
  );
  expect(seen[0].params).toMatchObject({
    scope: "all",
    protocol: "ssh",
    offset: 50,
    limit: 50,
  });
  expect(seen[1].params).toMatchObject({ scope: "own" });
});

test("a refused request keeps its status", async () => {
  fakeServer(() => ({ status: 403, data: { error: "no" } }));
  const { recordings } = (await client()).api;
  await expect(recordings.list({})).rejects.toMatchObject({ status: 403 });
  await expect(recordings.get(1)).rejects.toMatchObject({ status: 403 });
  await expect(recordings.index(1)).rejects.toMatchObject({ status: 403 });
});

test("reads only the asked bytes, signed in", async () => {
  const fetched = jest.fn(async (_url: string, _init: RequestInit) => ({
    status: 206,
    arrayBuffer: async () => new Uint8Array([1, 2]).buffer,
  }));
  global.fetch = fetched as unknown as typeof fetch;
  const { recordings } = (await client()).api;
  expect(await recordings.read(7, 10, 12)).toEqual(new Uint8Array([1, 2]));
  const [url, init] = fetched.mock.calls[0];
  expect(url).toBe(
    "https://termix.example/base/plugin-api/session-recording/7/content",
  );
  expect(init.headers).toMatchObject({ Range: "bytes=10-11" });
  expect(JSON.stringify(init.headers)).toContain("tok");
});

test("a whole file or an error instead of a part is refused", async () => {
  const { recordings } = (await client()).api;
  for (const status of [200, 404]) {
    global.fetch = (async () => ({ status })) as unknown as typeof fetch;
    await expect(recordings.read(7, 0, 5)).rejects.toMatchObject({ status });
  }
});
