import { accounts } from "@/core/accounts";
import {
  linkShowcaseServer,
  removeShowcaseServer,
  SHOWCASE_SERVER,
} from "@/showcase/server";

test("links a fake server with a community and a frozen plugin", async () => {
  const id = await linkShowcaseServer();
  const client = accounts.client(id)!;
  expect(accounts.getSnapshot().active.id).toBe(id);
  expect(client.serverPlugins?.map((p) => p.id)).toEqual(
    expect.arrayContaining(["hello-world", "tailscale"]),
  );
  const keys = await client.api.apiKeys.getApiKeys();
  expect(keys.apiKeys).toHaveLength(2);

  await removeShowcaseServer();
  expect(
    accounts
      .list()
      .some((a) => a.kind === "server" && a.serverUrl === SHOWCASE_SERVER),
  ).toBe(false);
});
