import {
  hostServerOnly,
  loginServerOnly,
} from "@/core/transport/local/server-only";
import { planConnection } from "@/core/transport/origin";
import type { Transport } from "@/core/transport/types";

const base = {
  sshOptions: {},
  socks5: { use: false, chain: [] },
  portKnock: [],
  hostKey: null,
  credential: null,
};

function repo(profiles: Record<number, any>) {
  return {
    profile: jest.fn(async (id: number) => profiles[id] ?? null),
    saveHostKey: jest.fn(),
    touchHostKey: jest.fn(),
  } as any;
}

const host = (over: object = {}) => ({
  id: 1,
  name: "Box",
  ip: "box.lan",
  port: 22,
  username: "root",
  authType: "password",
  password: "pw",
  ...over,
});

const relay = (available = true) =>
  ({
    kind: "relay",
    provides: ["shell", "server"],
    available,
    unavailableReason: available ? undefined : "Signed out.",
  }) as unknown as Transport;
const local = {
  kind: "local",
  provides: ["shell"],
  available: true,
} as unknown as Transport;

// What the phone does with every sign in type core has.
test.each([
  ["password", "device"],
  ["key", "device"],
  ["credential", "device"],
  ["none", "device"],
  ["tailscale", "device"],
  ["ssh-cert", "server"],
  ["vault", "server"],
  ["stepca", "server"],
  ["opkssh", "server"],
  ["agent", "server"],
  ["some-plugin", "server"],
])("%s signs in from the %s", (authType, way) => {
  const serverOnly = hostServerOnly(host({ authType }) as any);
  const inputs = { local, isSsh: true, serverOnly };
  const linked = { ...inputs, accountKind: "server" as const };

  for (const origin of ["auto", "device"] as const) {
    const plan = planConnection(origin, { ...linked, relay: relay() });
    expect(plan.attempts[0].kind).toBe(way === "server" ? "relay" : "local");
    expect(!!plan.serverOnly).toBe(way === "server");
  }

  const alone = planConnection("auto", {
    ...inputs,
    accountKind: "local",
    relay: null,
  });
  const signedOut = planConnection("auto", { ...linked, relay: relay(false) });
  if (way === "server") {
    expect(alone.attempts).toEqual([]);
    expect(alone.blocked?.reason).toMatch(/Termix server/);
    expect(signedOut.blocked?.reason).toMatch(/Signed out\.$/);
    for (const text of [alone.blocked!.reason, signedOut.blocked!.reason]) {
      expect(text).not.toMatch(/ssh-cert|stepca|some-plugin/);
    }
  } else {
    expect(alone.attempts).toEqual([local]);
    expect(signedOut.attempts).toEqual([local]);
  }
});

test("a host set to the server says nothing about switching", () => {
  const plan = planConnection("server", {
    accountKind: "server",
    local,
    relay: relay(),
    isSsh: true,
    serverOnly: hostServerOnly(host({ authType: "opkssh" }) as any),
  });
  expect(plan.attempts[0].kind).toBe("relay");
  expect(plan.serverOnly).toBeUndefined();
});

test("a reference in the linked login needs the server", async () => {
  const h = host({ authType: "credential", credentialId: 4, password: "" });
  const r = repo({
    1: { ...base, host: h, credential: { password: "bw://item/password" } },
  });
  expect((await loginServerOnly(r, h as any))?.message).toMatch(
    /secret manager/,
  );
});

test("so does one in the username, passphrase or proxy", async () => {
  for (const over of [
    { username: "op://v/i/u" },
    { authType: "key", key: "KEY", keyPassword: "op://v/i/p" },
  ]) {
    const h = host(over);
    expect(
      await loginServerOnly(repo({ 1: { ...base, host: h } }), {
        id: 1,
        authType: h.authType,
      } as any),
    ).not.toBeNull();
  }
  const h = host();
  const socks5 = { use: true, host: "p", password: "vault://a#b", chain: [] };
  expect(
    await loginServerOnly(repo({ 1: { ...base, host: h, socks5 } }), h as any),
  ).not.toBeNull();
});

test("a jump host with a certificate needs the server", async () => {
  const h = host({ jumpHosts: [{ hostId: 2 }] });
  const r = repo({
    1: { ...base, host: h },
    2: { ...base, host: host({ id: 2, authType: "ssh-cert" }) },
  });
  expect((await loginServerOnly(r, h as any))?.title).toBe("SSH certificate");
});

test("a plain login stays on the phone, and a broken read does not block it", async () => {
  const h = host();
  expect(
    await loginServerOnly(repo({ 1: { ...base, host: h } }), h as any),
  ).toBeNull();
  const broken = {
    profile: jest.fn(async () => Promise.reject(new Error("x"))),
  };
  expect(await loginServerOnly(broken as any, h as any)).toBeNull();
});

test("a host behind a Cloudflare Tunnel goes through the server", async () => {
  const saved = host({
    pluginSettings: { "ssh-terminal": { cloudflareTunnelEnabled: true } },
  });
  const why = await loginServerOnly(
    repo({ 1: { ...base, host: saved } }),
    host() as any,
  );
  expect(why?.title).toBe("Cloudflare Tunnel");
  const off = host({
    pluginSettings: { "ssh-terminal": { cloudflareTunnelEnabled: false } },
  });
  await expect(
    loginServerOnly(repo({ 1: { ...base, host: off } }), host() as any),
  ).resolves.toBeNull();
});
