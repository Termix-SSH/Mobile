import { AccountClient } from "@/core/api/AccountClient";
import { parseServerPlugins } from "@/core/api/compat/server-features";
import { FeatureRegistry } from "@/core/features/registry";
import { accountStorage } from "@/core/storage/kv";
import { registerBuiltInFeatures } from "@/features";
import { resetStorage } from "../helpers/http";
import { LIST_26_12, LIST_27_1 } from "../helpers/plugin-lists";

beforeEach(resetStorage);

async function featuresOn(list: unknown[]) {
  const client = new AccountClient({
    accountId: "a",
    serverUrl: "https://t.example",
    storage: accountStorage("a"),
  });
  await client.storage.data.set("apiGeneration", "plugin");
  await client.storage.data.setJson("serverPlugins", parseServerPlugins(list));
  await client.load();
  const registry = new FeatureRegistry();
  registerBuiltInFeatures(registry);
  const ctx = { account: { id: "a", kind: "server" } as any, client };
  return {
    ids: registry.available(ctx).map((f) => f.id),
    opens: (type: string) => registry.canOpen(type, {}, ctx),
  };
}

test("a 26.12 and a 27.1 server give the app the same features", async () => {
  const old = await featuresOn(LIST_26_12);
  // The 27.1 list has Homepage off.
  const homepage = { ...LIST_27_1[1], id: "homepage" };
  const now = await featuresOn([...LIST_27_1, homepage]);
  // What only 27.1 has.
  const added = /^file-manager\.(ftp|webdav|smb)(\.editor)?$/;
  expect(old.ids.filter((id) => added.test(id))).toEqual([]);
  expect(now.ids.filter((id) => added.test(id))).toHaveLength(6);
  expect(now.ids.filter((id) => !added.test(id))).toEqual(old.ids);
  for (const type of ["terminal", "filemanager", "docker", "stats", "tunnel"]) {
    expect([type, old.opens(type), now.opens(type)]).toEqual([
      type,
      true,
      true,
    ]);
  }
});

test("with every feature off, what runs over the phone's own SSH stays", async () => {
  const off = LIST_27_1.map((p) => ({
    ...p,
    enabled: false,
    state: "disabled",
  }));
  const { ids, opens } = await featuresOn(off);
  expect(ids).toEqual(expect.arrayContaining(["file-manager", "docker"]));
  expect(ids).not.toContain("terminal");
  expect(ids).not.toContain("snippets");
  expect(ids).not.toContain("homepage");
  expect(opens("docker")).toBe(true);
});
