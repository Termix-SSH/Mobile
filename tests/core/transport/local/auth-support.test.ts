import { AppError } from "@/core/errors";
import {
  hasSecretRef,
  realSecret,
  withoutSecretRefs,
} from "@/core/secret-refs";
import {
  assertDeviceAuth,
  isDeviceAuth,
  needsServerMessage,
  serverAuthPlugin,
  signInFirstMessage,
} from "@/core/transport/local/auth-support";

test("the phone does password, key, login, none and tailscale", () => {
  for (const t of ["password", "key", "credential", "none", "tailscale"]) {
    expect(isDeviceAuth(t)).toBe(true);
    expect(() => assertDeviceAuth(t)).not.toThrow();
  }
});

test("browser sign in types name their product", () => {
  expect(needsServerMessage("opkssh")).toMatch(/^OPKSSH needs a Termix server/);
  expect(needsServerMessage("vault")).toMatch(/^Vault needs/);
  expect(needsServerMessage("stepca")).toMatch(/^Step CA needs/);
  expect(needsServerMessage("agent")).toMatch(/no SSH agent/);
  expect(needsServerMessage("ssh-cert")).toMatch(
    /^SSH certificate needs a Termix server/,
  );
  // A type the app doesn't know is never shown by its raw name.
  expect(needsServerMessage("my-plugin")).not.toContain("my-plugin");
  expect(needsServerMessage("my-plugin")).toMatch(/Link one/);
});

test("server only types map to their plugin id", () => {
  expect(serverAuthPlugin("stepca")).toBe("step-ca");
  expect(serverAuthPlugin("ssh-cert")).toBe("vault");
  expect(serverAuthPlugin("opkssh")).toBe("opkssh");
  expect(serverAuthPlugin("password")).toBeNull();
});

test("a server only type is refused with AUTH_NEEDS_SERVER", () => {
  try {
    assertDeviceAuth("vault");
    throw new Error("did not throw");
  } catch (e) {
    expect(e).toBeInstanceOf(AppError);
    expect((e as AppError).code).toBe("AUTH_NEEDS_SERVER");
  }
});

test("every kind of secret reference is known, and plain passwords are not", () => {
  for (const ref of [
    "op://V/I/password",
    "infisical://p/e/K",
    "bws://id",
    "bw://item/password",
    "vault://secret/data#k",
    "kdbx://group/entry",
    "aws-sm://name",
    "azkv://name",
    "gcpsm://p/s",
  ]) {
    expect(hasSecretRef(ref)).toBe(true);
    expect(realSecret(ref)).toBeUndefined();
  }
  for (const plain of ["http://x", "op:/a", "a op://b", "op://", ""]) {
    expect(hasSecretRef(plain)).toBe(false);
    expect(realSecret(plain)).toBe(plain);
  }
});

test("references are left out of what goes to the server", () => {
  expect(
    withoutSecretRefs({ id: 1, password: "op://a/b/c", keyPassword: "x" }),
  ).toEqual({ id: 1, keyPassword: "x" });
  const plain = { id: 1, password: "x" };
  expect(withoutSecretRefs(plain)).toBe(plain);
});

test("secret references need the server", () => {
  expect(hasSecretRef("hunter2", undefined)).toBe(false);
  expect(hasSecretRef(" op://Vault/Item/password")).toBe(true);
  expect(() => assertDeviceAuth("password", "op://V/I/f")).toThrow(
    /secret manager/,
  );
  expect(() => assertDeviceAuth("key", undefined, "op://V/I/key")).toThrow(
    AppError,
  );
});

test("file and docker connects tell the user to sign in from a terminal", () => {
  expect(signInFirstMessage("opkssh")).toBe(
    "Sign in with OPKSSH first. Open a terminal to this host once, then try again.",
  );
  expect(signInFirstMessage("stepca")).toMatch(/Step CA/);
  expect(signInFirstMessage("warpgate")).toBeNull();
  expect(signInFirstMessage(true)).toBeNull();
  expect(signInFirstMessage(undefined)).toBeNull();
});
