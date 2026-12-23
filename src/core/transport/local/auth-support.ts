/**
 * Which sign in types the phone engine can do alone and which need a linked
 * server plugin. Local mode reads this to say what is missing.
 */
import { AppError } from "@/core/errors";
import { hasSecretRef } from "@/core/secret-refs";
import { deviceWord } from "@/utils/device-word";
import { t } from "@/i18n";

export const DEVICE_AUTH_TYPES = [
  "password",
  "key",
  "credential",
  "none",
  "tailscale",
];

interface ServerAuth {
  plugin: string;
  title: string;
  why: string;
}

const SERVER_AUTH: Record<string, ServerAuth> = {
  // One type for Vault, OpenBao and step-ca since 27.1. Older servers keep
  // the two types below.
  "ssh-cert": {
    plugin: "vault",
    title: t("transport.local.authSupport.sshCertificate"),
    why: t("transport.local.authSupport.theSignInAndThe"),
  },
  opkssh: {
    plugin: "opkssh",
    title: "OPKSSH",
    why: t("transport.local.authSupport.theSignInAndThe"),
  },
  vault: {
    plugin: "vault",
    title: t("transport.local.authSupport.vault"),
    why: t("transport.local.authSupport.theSignInAndThe"),
  },
  stepca: {
    plugin: "step-ca",
    title: t("transport.local.authSupport.stepCa"),
    why: t("transport.local.authSupport.theSignInAndThe"),
  },
  agent: {
    plugin: "ssh-terminal",
    title: t("transport.local.authSupport.sshAgent"),
    why: t("transport.local.authSupport.theHasNoSshAgent", { deviceWord }),
  },
};

/** Plugin ids behind server only sign in types, for showing them in a picker. */
export function serverAuthPlugin(authType: string): string | null {
  // The phone can do it too, but a server needs its plugin or 27.1.
  if (authType === "tailscale") return "tailscale";
  return SERVER_AUTH[authType]?.plugin ?? null;
}

export function isDeviceAuth(authType: string): boolean {
  return DEVICE_AUTH_TYPES.includes(authType);
}

/** Why only the server can sign in to a host. */
export interface ServerOnly {
  /** What it needs the server for, like "OPKSSH". */
  title: string;
  message: string;
}

/** The phone can't sign in to this host, but a server can. */
export class NeedsServerError extends AppError {
  constructor(readonly reason: ServerOnly) {
    super(reason.message, "AUTH_NEEDS_SERVER");
  }
}

export function needsServerMessage(authType: string): string {
  const info = SERVER_AUTH[authType];
  if (!info) return t("transport.local.authSupport.thisHostSignsInWith");
  return t("transport.local.authSupport.needsATermixServerBecause", {
    title: info.title,
    why: info.why,
  });
}

export function secretRefMessage(): string {
  return t("transport.local.authSupport.thisHostUsesASecret");
}

/** Null when the phone can sign in with this type and these secrets. */
export function serverOnly(
  authType: string,
  ...secrets: unknown[]
): ServerOnly | null {
  if (!isDeviceAuth(authType)) {
    return {
      title:
        SERVER_AUTH[authType]?.title ??
        t("transport.local.authSupport.thisSignIn"),
      message: needsServerMessage(authType),
    };
  }
  if (hasSecretRef(...secrets)) {
    return {
      title: t("transport.local.authSupport.aSecretManager"),
      message: secretRefMessage(),
    };
  }
  return null;
}

/** Throws when the phone cannot sign in with this type or these secrets. */
export function assertDeviceAuth(
  authType: string,
  ...secrets: unknown[]
): void {
  const reason = serverOnly(authType, ...secrets);
  if (reason) throw new NeedsServerError(reason);
}

/** Sign ins the server runs in a browser, by interaction id. */
export const BROWSER_SIGN_IN_TITLES: Record<string, string> = {
  opkssh: "OPKSSH",
  "ssh-cert": t("transport.local.authSupport.sshCertificate"),
  vault: "Vault",
  stepca: t("transport.local.authSupport.stepCa"),
};

/**
 * File and Docker connects can't start a browser sign in, only the terminal
 * can. Returns what to tell the user, or null for any other reply.
 */
export function signInFirstMessage(interaction: unknown): string | null {
  if (typeof interaction !== "string") return null;
  const title = BROWSER_SIGN_IN_TITLES[interaction];
  return title
    ? t("transport.local.authSupport.signInWithFirstOpen", { title })
    : null;
}
