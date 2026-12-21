import { AccountClient } from "@/core/api/AccountClient";
import { parseServerPlugins } from "@/core/api/compat/server-features";
import { accountStorage } from "@/core/storage/kv";
import { fakeServer, resetStorage } from "../../../helpers/http";
import {
  credentialTools,
  LIST_26_12,
  LIST_27_1,
} from "../../../helpers/plugin-lists";

beforeEach(resetStorage);

async function client(list: unknown[]) {
  const c = new AccountClient({
    accountId: "a",
    serverUrl: "https://t.example",
    storage: accountStorage("a"),
  });
  await c.storage.data.set("apiGeneration", "plugin");
  await c.storage.data.setJson("serverPlugins", parseServerPlugins(list));
  await c.load();
  return c;
}

const without = (list: { id?: unknown }[]) =>
  list.filter((p) => p.id !== credentialTools.id);

test("27.1 makes RSA keys itself, with no plugin", async () => {
  const seen = fakeServer(() => ({
    data: { privateKey: "PRIV", publicKey: "PUB" },
  }));
  const c = await client(without(LIST_27_1));
  expect(c.api.keys.canMakeRsa()).toBe(true);
  expect(
    await c.api.keys.makeRsaKeyPair(4096, { passphrase: "pp", comment: "me" }),
  ).toEqual({ privateKey: "PRIV", publicKey: "PUB" });
  const last = seen[seen.length - 1];
  expect(new URL(last.url).pathname).toBe("/credentials/keys/generate");
  expect(last.data).toEqual({
    type: "ssh-rsa",
    bits: 4096,
    passphrase: "pp",
    comment: "me",
  });
});

test("26.12 needs the plugin and uses its old route", async () => {
  const seen = fakeServer(() => ({
    data: { private_key: "PRIV", public_key: "PUB" },
  }));
  const c = await client(LIST_26_12);
  expect(c.api.keys.canMakeRsa()).toBe(true);
  expect(await c.api.keys.makeRsaKeyPair(2048)).toEqual({
    privateKey: "PRIV",
    publicKey: "PUB",
  });
  const last = seen[seen.length - 1];
  expect(new URL(last.url).pathname).toBe("/credentials/generate-key-pair");
  expect(last.data).toEqual({ keyType: "ssh-rsa", keySize: 2048 });

  await resetStorage();
  expect((await client(without(LIST_26_12))).api.keys.canMakeRsa()).toBe(false);
});
