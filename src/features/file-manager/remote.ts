import type { RemoteFilesProtocol } from "@/core/api/modules/files";
import type { SSHHost } from "@/types";

/** The file protocols only a server speaks, and the host switch of each. */
export const REMOTE_FILES: Record<
  RemoteFilesProtocol,
  { label: string; toggle: "enableFtp" | "enableWebdav" | "enableSmb" }
> = {
  ftp: { label: "FTP", toggle: "enableFtp" },
  webdav: { label: "WebDAV", toggle: "enableWebdav" },
  smb: { label: "SMB", toggle: "enableSmb" },
};

export const REMOTE_PROTOCOLS = Object.keys(
  REMOTE_FILES,
) as RemoteFilesProtocol[];

export function asRemoteProtocol(
  value: string | undefined,
): RemoteFilesProtocol | undefined {
  return REMOTE_PROTOCOLS.find((p) => p === value);
}

/** What a files tab opens on a host without SSH, like one from another device. */
export function firstRemoteProtocol(
  host: SSHHost,
): RemoteFilesProtocol | undefined {
  return REMOTE_PROTOCOLS.find((p) => host[REMOTE_FILES[p].toggle]);
}
