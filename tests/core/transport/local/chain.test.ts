import { openChain, type ChainHandlers } from "@/core/transport/local/chain";
import { SshError, type SshPrompts } from "@/modules/termix-ssh";

const mockConnect = jest.fn();
jest.mock("@/modules/termix-ssh", () => ({
  ...jest.requireActual("@/modules/termix-ssh"),
  connect: (...args: unknown[]) => mockConnect(...args),
}));

const host = {
  id: 0,
  name: "box",
  ip: "10.0.0.2",
  port: 22,
  username: "root",
  authType: "password",
  password: "pw",
} as any;

const key = {
  host: "10.0.0.2",
  port: 22,
  keyType: "ssh-ed25519",
  blobHex: "ab",
  sha256: "SHA256:k",
} as any;

const handlers = (over: Partial<ChainHandlers> = {}): ChainHandlers => ({
  askHostKey: null,
  askKbd: async () => null,
  ...over,
});

/** An engine that only ends when it is cancelled, or after `secs`. */
function engine(secs: number | null, hello: boolean) {
  mockConnect.mockImplementation(
    (_c: unknown, prompts: SshPrompts, { signal }: { signal?: AbortSignal }) =>
      new Promise((resolve, reject) => {
        signal?.addEventListener("abort", () =>
          reject(new SshError("cancelled", "Cancelled")),
        );
        if (hello) void prompts.verifyHostKey(key);
        if (secs !== null) setTimeout(() => resolve("session"), secs * 1000);
      }),
  );
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test("a silent server is left after 12 seconds when there is another way", async () => {
  engine(null, false);
  const failed = openChain(
    undefined,
    host,
    null,
    handlers({ connectTimeoutSecs: 8 }),
  ).catch((e) => e);
  await jest.advanceTimersByTimeAsync(12_000);
  expect(await failed).toMatchObject({ kind: "timeout" });
});

test("a server that answered keeps its time to sign in", async () => {
  engine(30, true);
  const chain = openChain(
    undefined,
    host,
    null,
    handlers({ connectTimeoutSecs: 8 }),
  );
  await jest.advanceTimersByTimeAsync(30_000);
  expect((await chain).target).toBe("session");
});

test("with no other way it waits as long as the engine does", async () => {
  engine(30, false);
  const chain = openChain(undefined, host, null, handlers());
  await jest.advanceTimersByTimeAsync(30_000);
  expect((await chain).target).toBe("session");
});

test("closing the tab still counts as cancelled", async () => {
  engine(null, false);
  const abort = new AbortController();
  const failed = openChain(
    undefined,
    host,
    null,
    handlers({ connectTimeoutSecs: 8, signal: abort.signal }),
  ).catch((e) => e);
  await jest.advanceTimersByTimeAsync(1000);
  abort.abort();
  expect(await failed).toMatchObject({ kind: "cancelled" });
});
