import {
  forgetPassphrases,
  setPassphrasePrompter,
  withPassphrase,
} from "@/core/transport/local/passphrase";
import { SshError } from "@/modules/termix-ssh";

const locked = () => new SshError("passphraseRequired", "locked");
const wrong = () => new SshError("badPassphrase", "wrong");

/** A key that opens with "right". */
const open = jest.fn(async (passphrase?: string) => {
  if (passphrase === undefined) throw locked();
  if (passphrase !== "right") throw wrong();
  return "session";
});

let restore = () => {};
function answers(...list: (string | null)[]) {
  const ask = jest.fn(async () => list.shift() ?? null);
  restore = setPassphrasePrompter(ask);
  return ask;
}

beforeEach(() => {
  open.mockClear();
  forgetPassphrases();
});
afterEach(() => restore());

test("asks, says when it was wrong, and remembers what worked", async () => {
  const ask = answers("typo", "right");
  await expect(withPassphrase("k", "web", true, open)).resolves.toBe("session");
  expect(ask.mock.calls).toEqual([
    [{ hostName: "web", retry: false }],
    [{ hostName: "web", retry: true }],
  ]);
  // A reconnect with nobody there uses the one typed before.
  await expect(withPassphrase("k", "web", false, open)).resolves.toBe(
    "session",
  );
  expect(ask).toHaveBeenCalledTimes(2);
});

test("cancel says why it stopped instead of the engine's error", async () => {
  answers(null);
  await expect(withPassphrase("k", "web", true, open)).rejects.toMatchObject({
    code: "PASSPHRASE_NEEDED",
  });
});

test("background work never asks", async () => {
  const ask = answers("right");
  await expect(withPassphrase("k", "web", false, open)).rejects.toMatchObject({
    kind: "passphraseRequired",
  });
  expect(ask).not.toHaveBeenCalled();
});

test("two connections with the same key ask once", async () => {
  const ask = answers("right");
  await Promise.all([
    withPassphrase("k", "web", true, open),
    withPassphrase("k", "db", true, open),
  ]);
  expect(ask).toHaveBeenCalledTimes(1);
});

test("different keys ask one after the other", async () => {
  let release!: (v: string) => void;
  const ask = jest
    .fn()
    .mockImplementationOnce(() => new Promise((r) => (release = r)))
    .mockResolvedValue("right");
  restore = setPassphrasePrompter(ask);
  const both = Promise.all([
    withPassphrase("k1", "web", true, open),
    withPassphrase("k2", "db", true, open),
  ]);
  await new Promise((r) => setTimeout(r, 0));
  expect(ask).toHaveBeenCalledTimes(1);
  release("right");
  await both;
  expect(ask).toHaveBeenCalledTimes(2);
});

test("other failures pass through", async () => {
  const ask = answers("right");
  const refused = new SshError("auth", "refused");
  await expect(
    withPassphrase("k", "web", true, () => Promise.reject(refused)),
  ).rejects.toBe(refused);
  expect(ask).not.toHaveBeenCalled();
});
