import type { HostConnectRepository } from "@/core/data/types";
import type { TerminalHostConfig } from "../types";
import { NeedsServerError, serverOnly, type ServerOnly } from "./auth-support";
import { resolveLogin } from "./resolve";

/** What a host says about its own login. Lists often leave the secrets out. */
export type LoginHost = { id: number } & Partial<TerminalHostConfig>;

/** From the host alone, without reading its saved login. */
export function hostServerOnly(host: LoginHost): ServerOnly | null {
  return serverOnly(
    host.authType ?? "none",
    host.username,
    host.password,
    host.key,
    host.keyPassword,
  );
}

function why(run: () => unknown): ServerOnly | null {
  try {
    run();
    return null;
  } catch (err) {
    // Anything else is said when the connection is tried.
    return err instanceof NeedsServerError ? err.reason : null;
  }
}

/**
 * Why only the server can sign in, read from the saved host, its login and
 * its jump hosts before anything is dialed. Null when the phone can try.
 */
export async function loginServerOnly(
  repo: HostConnectRepository | undefined,
  host: LoginHost,
): Promise<ServerOnly | null> {
  const own = hostServerOnly(host);
  if (own || !repo || !(host.id > 0)) return own;
  const config = host as TerminalHostConfig;
  const profile = await repo.profile(host.id).catch(() => null);
  if (!profile) return null;
  let jumps: number[] = [];
  const target = why(() => {
    jumps = resolveLogin(profile, config).jumpHostIds;
  });
  if (target) return target;
  for (const id of jumps) {
    const jump = await repo.profile(id).catch(() => null);
    const reason =
      jump && why(() => resolveLogin(jump, config, { jump: true }));
    if (reason) return reason;
  }
  return null;
}
