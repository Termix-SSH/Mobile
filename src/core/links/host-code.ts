import { decodeHostShare } from "@/core/hosts/transfer/share";
import type { SSHHost } from "@/types";
import { ADDRESS, CONTROL, hostLinkDraft, parseHostLink } from "./host-link";
import { parseSessionLink, sessionHostLink } from "./session-link";

/**
 * What a scanned code or opened link fills the add host form with: an add host
 * link from the web app, a host another phone shares, or an ssh:// link.
 */
export function readHostCode(text: string): Partial<SSHHost> | null {
  const code = text.trim();
  const link = parseHostLink(code);
  if (link) return hostLinkDraft(link);
  const session = parseSessionLink(code);
  if (session) return hostLinkDraft(sessionHostLink(session));
  const shared = decodeHostShare(code);
  if (!shared || !ADDRESS.test(shared.ip)) return null;
  const { name, username, folder = "", tags = [] } = shared;
  return CONTROL.test([name, username, folder, ...tags].join(""))
    ? null
    : (shared as Partial<SSHHost>);
}
