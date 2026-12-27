import { accounts } from "@/core/accounts";
import { readSignIn } from "@/core/accounts/link/methods";
import {
  linkShowcaseServer,
  removeShowcaseServer,
  SHOWCASE_SERVER,
  showcasePath,
} from "@/showcase/server";

test("links a fake server with a community and a frozen plugin", async () => {
  const id = await linkShowcaseServer();
  const client = accounts.client(id)!;
  expect(accounts.getSnapshot().active.id).toBe(id);
  expect(client.serverPlugins?.map((p) => p.id)).toEqual(
    expect.arrayContaining(["hello-world", "workspaces"]),
  );
  expect(client.hasBuiltInFeatures()).toBe(true);
  const keys = await client.api.apiKeys.getApiKeys();
  expect(keys.apiKeys).toHaveLength(2);
  expect((await client.api.totp.setupTOTP()).secret).toBeTruthy();
  expect(await client.api.server.getDatabaseHealth()).toEqual({ status: "ok" });
  const signIn = await readSignIn(client);
  expect(signIn.reachable).toBe(true);
  expect(signIn.options.map((o) => o.kind)).toEqual([
    "password",
    "redirect",
    "browser",
  ]);

  await removeShowcaseServer();
  expect(
    accounts
      .list()
      .some((a) => a.kind === "server" && a.serverUrl === SHOWCASE_SERVER),
  ).toBe(false);
});

test("only answers for its own address", () => {
  expect(showcasePath(`${SHOWCASE_SERVER}/users/me?a=1`)).toBe("/users/me");
  expect(showcasePath(`${SHOWCASE_SERVER}.other.net/users/me`)).toBeNull();
  expect(showcasePath("https://example.com/")).toBeNull();
});
