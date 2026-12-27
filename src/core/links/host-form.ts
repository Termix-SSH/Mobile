import type { SSHHost } from "@/types";
import type { SessionLink } from "./session-link";

/** A form a link asked for, until the Hosts screen shows it. */
export type HostFormRequest =
  | { form: "add"; draft: Partial<SSHHost> }
  | { form: "quick"; link: SessionLink };

let waiting: HostFormRequest | null = null;

export function requestHostForm(request: HostFormRequest): void {
  waiting = request;
}

/** Hands the request out once. */
export function takeHostForm(): HostFormRequest | null {
  const request = waiting;
  waiting = null;
  return request;
}
