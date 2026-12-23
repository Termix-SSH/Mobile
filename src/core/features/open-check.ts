import {
  checkNeeds,
  planConnection,
  planFor,
  type ConnectionOrigin,
  type ConnectionPlan,
  type LoginHost,
  type NeedsResult,
  type ServerOnly,
} from "@/core/transport";
import { accounts } from "@/core/accounts";
import { features } from "./registry";
import { deviceWord } from "@/utils/device-word";
import { t as tr } from "@/i18n";

export interface OpenCheck extends NeedsResult {
  plan: ConnectionPlan;
  /** The server is used because the phone can't sign in to this host. */
  serverOnly?: ServerOnly;
}

/**
 * How a tab of `type` would connect this host, narrowed to what the tab
 * needs. `blocked` says why it can't and which origin would work.
 */
export async function checkOpen(
  accountId: string | null,
  host: LoginHost & { connectFrom?: string },
  isSsh: boolean,
  type: string,
  origin?: ConnectionOrigin,
): Promise<OpenCheck> {
  const direct = !!features.sessionTab(type)?.dialsDirectly;
  const { inputs, ...plan } = await planFor(
    accountId,
    host,
    isSsh || direct,
    origin,
    !direct,
  );
  const title = features.sessionFeature(type)?.title ?? "This";
  const relayRequires = features.sessionTab(type)?.relayRequires;
  const client =
    relayRequires && inputs.accountKind === "server"
      ? accounts.client(accountId ?? accounts.active().id)
      : null;
  const relayOk = relayRequires ? !!client?.supports(relayRequires) : true;
  const result = checkNeeds(
    features.sessionNeeds(type),
    plan,
    title,
    (o) => planConnection(o, inputs),
    { relayOk },
  );
  return { ...result, plan, serverOnly: plan.serverOnly };
}

/**
 * Keeps only the ways where the phone dials the host itself, for Telnet in
 * the terminal. The server opens Telnet in its own view instead.
 */
export function deviceDialOnly(check: OpenCheck): OpenCheck {
  const attempts = check.attempts.filter((t) => t.provides.includes("tcp"));
  if (attempts.length || check.blocked) return { ...check, attempts };
  return {
    ...check,
    attempts,
    blocked: {
      reason: tr("features.openCheck.telnetInTheTerminalNeeds", { deviceWord }),
      fix: "device",
    },
  };
}
