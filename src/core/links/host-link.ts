import type { SSHHost } from "@/types";

/**
 * Reads a link or QR code that opens the add host form filled in. The web app
 * makes them (`src/types/host-link.ts` in Termix), so the rules are the same:
 *
 *   termix://add-host#v=1&name=..&address=..&port=..&protocol=..&user=..&tag=..
 *   https://<server>[/base]/#add-host&v=1&name=..&address=..
 *
 * It never carries a password or a key.
 */
export interface HostLink {
  name: string;
  address: string;
  port?: number;
  protocol: string;
  username: string;
  tags: string[];
}

export const HOST_LINK = /^termix:/i;
const MAX_LINK = 2000;
const MAX_NAME = 100;
const MAX_ADDRESS = 255;
const MAX_USER = 255;
const MAX_TAGS = 20;
const MAX_TAG = 50;

const WEB_MARK = "add-host&";
const APP_PREFIX = "termix://add-host";

export const CONTROL =
  // eslint-disable-next-line no-control-regex
  /[\u0000-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/;
/** Host names and IPv4 or IPv6 addresses, with an optional zone. */
export const ADDRESS = /^[\p{L}\p{N}._:%[\]-]+$/u;
const PROTOCOL = /^[a-z0-9-]{1,32}$/;

const text = (value: string | null, max: number): string | null => {
  const clean = (value ?? "").trim();
  return clean.length > max || CONTROL.test(clean) ? null : clean;
};

/** Null when it is not a link this can use. Unknown keys are ignored. */
export function parseHostLink(raw: string): HostLink | null {
  if (typeof raw !== "string" || raw.length > MAX_LINK) return null;
  const hash = raw.indexOf("#");
  if (hash === -1) return null;
  const before = raw.slice(0, hash);
  let fragment = raw.slice(hash + 1);
  if (fragment.startsWith(WEB_MARK)) {
    fragment = fragment.slice(WEB_MARK.length);
  } else if (before.replace(/\/$/, "") !== APP_PREFIX) {
    return null;
  }
  const params = new URLSearchParams(fragment);
  if (params.get("v") !== "1") return null;

  const address = text(params.get("address"), MAX_ADDRESS);
  const name = text(params.get("name"), MAX_NAME);
  const username = text(params.get("user"), MAX_USER);
  const protocol = params.get("protocol") ?? "ssh";
  if (!address || !ADDRESS.test(address)) return null;
  if (name === null || username === null || !PROTOCOL.test(protocol)) {
    return null;
  }

  const portText = params.get("port");
  const port = portText === null ? undefined : Number(portText);
  if (
    port !== undefined &&
    (!Number.isInteger(port) || port < 1 || port > 65535)
  ) {
    return null;
  }

  const tags: string[] = [];
  for (const value of params.getAll("tag").slice(0, MAX_TAGS)) {
    const tag = text(value, MAX_TAG);
    if (tag && !tags.includes(tag)) tags.push(tag);
  }
  return { name, address, port, protocol, username, tags };
}

/** The add host form's start for a link. */
export function hostLinkDraft(link: HostLink): Partial<SSHHost> {
  const { protocol, port, username } = link;
  const draft: Partial<SSHHost> = {
    name: link.name,
    ip: link.address,
    tags: link.tags,
  };
  const other = { ...draft, enableSsh: false, enableTerminal: false };
  switch (protocol) {
    case "ssh":
      return { ...draft, port, username };
    case "rdp":
      return { ...other, enableRdp: true, rdpPort: port, rdpUser: username };
    case "vnc":
      return { ...other, enableVnc: true, vncPort: port, vncUser: username };
    case "telnet":
      return {
        ...other,
        enableTelnet: true,
        telnetPort: port,
        telnetUser: username,
      };
    case "ftp":
    case "webdav":
    case "smb":
      return {
        ...other,
        enableFtp: protocol === "ftp",
        enableWebdav: protocol === "webdav",
        enableSmb: protocol === "smb",
        pluginSettings: { "file-manager": { [`${protocol}Port`]: port } },
        protocolAuth: { [protocol]: { authType: "direct", username } },
      };
    default:
      // The phone has no form for it: the port is not SSH's, so it stays out.
      return draft;
  }
}
