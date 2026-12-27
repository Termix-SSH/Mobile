import type { SSHHost } from "@/types";
import { isSshHost } from "@/utils/hosts";
import { ADDRESS, CONTROL, type HostLink } from "./host-link";

/**
 * `ssh://user@host:port` links from other apps, and the same for rdp and vnc.
 * Anything can send one, so only the user, address and port are read and
 * everything else is refused or dropped. A password in the link is never kept.
 */
export type SessionProtocol = "ssh" | "rdp" | "vnc";

export interface SessionLink {
  protocol: SessionProtocol;
  address: string;
  port?: number;
  username: string;
}

export const SESSION_LINK = /^(ssh|rdp|vnc):/i;
const DEFAULT_PORT: Record<SessionProtocol, number> = {
  ssh: 22,
  rdp: 3389,
  vnc: 5900,
};
const MAX_LINK = 2000;
const MAX_ADDRESS = 255;
const MAX_USER = 255;

function decode(value: string): string | null {
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

/** Null for anything that is not a plain link to a machine. */
export function parseSessionLink(url: string): SessionLink | null {
  if (typeof url !== "string" || url.length > MAX_LINK || CONTROL.test(url)) {
    return null;
  }
  const match = /^(ssh|rdp|vnc):\/\/([^/?#]+)/i.exec(url);
  if (!match) return null;
  const protocol = match[1].toLowerCase() as SessionProtocol;

  const parts = match[2].split("@");
  if (parts.length > 2) return null;
  const target = parts[parts.length - 1];
  // After ":" is a password, after ";" are connection options.
  const username = parts.length === 2 ? decode(parts[0].split(/[:;]/)[0]) : "";
  if (
    username === null ||
    username.length > MAX_USER ||
    CONTROL.test(username) ||
    /\s/.test(username) ||
    username.startsWith("-")
  ) {
    return null;
  }

  const found =
    /^\[([^[\]]+)\](?::(\d*))?$/.exec(target) ??
    /^([^:[\]]+)(?::(\d*))?$/.exec(target);
  const address = found && decode(found[1]);
  if (
    !address ||
    address.length > MAX_ADDRESS ||
    !ADDRESS.test(address) ||
    address.startsWith("-")
  ) {
    return null;
  }
  const port = found[2] ? Number(found[2]) : undefined;
  if (port !== undefined && (port < 1 || port > 65535)) return null;
  return { protocol, address, port, username };
}

const bare = (address: string) =>
  address
    .trim()
    .replace(/^\[|\]$/g, "")
    .toLowerCase();

function savedLogin(host: SSHHost, protocol: SessionProtocol) {
  if (protocol === "rdp") {
    return host.enableRdp ? { port: host.rdpPort, user: host.rdpUser } : null;
  }
  if (protocol === "vnc") {
    return host.enableVnc ? { port: host.vncPort, user: host.vncUser } : null;
  }
  return isSshHost(host) ? { port: host.port, user: host.username } : null;
}

/**
 * The saved host a link means: the same address, port and, when the link has
 * one, user. A link for another user or port is not that host.
 */
export function findSessionHost(
  hosts: SSHHost[],
  link: SessionLink,
): SSHHost | null {
  const standard = DEFAULT_PORT[link.protocol];
  return (
    hosts.find((host) => {
      const login = savedLogin(host, link.protocol);
      return (
        !!login &&
        bare(host.ip ?? "") === bare(link.address) &&
        Number(login.port || standard) === (link.port ?? standard) &&
        (!link.username || login.user === link.username)
      );
    }) ?? null
  );
}

/** What the question shows, like `root@10.0.0.5:22`. */
export function sessionTarget(link: SessionLink): string {
  const address = link.address.includes(":")
    ? `[${link.address}]`
    : link.address;
  const user = link.username ? `${link.username}@` : "";
  return `${user}${address}:${link.port ?? DEFAULT_PORT[link.protocol]}`;
}

/** The link as the add host form reads it. */
export function sessionHostLink(link: SessionLink): HostLink {
  return { ...link, name: "", tags: [] };
}
