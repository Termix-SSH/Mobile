import { useSyncExternalStore } from "react";
import { plainStore } from "@/core/storage/kv";

/**
 * The last OS name each host reported in its stats, so host rows can show an
 * OS logo without asking the host again. Keys are account and host id.
 */
const KEY = "termix_host_os_v1";
const MAX_HOSTS = 2000;

let names: Record<string, string> = {};
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

const notify = () => {
  for (const listener of listeners) listener();
};

export function loadHostOs(): Promise<void> {
  loading ??= plainStore
    .getJson<Record<string, string>>(KEY)
    .then((saved) => {
      if (!saved || typeof saved !== "object" || Array.isArray(saved)) return;
      // What was reported while loading is newer.
      names = { ...saved, ...names };
      notify();
    })
    .catch(() => {});
  return loading;
}

export async function rememberHostOs(
  accountId: string,
  hostId: number,
  os: unknown,
): Promise<void> {
  if (typeof os !== "string") return;
  const name = os.trim().slice(0, 120);
  if (!name) return;
  await loadHostOs();
  const id = `${accountId}:${hostId}`;
  if (names[id] === name) return;
  const next = { ...names, [id]: name };
  const ids = Object.keys(next);
  if (ids.length > MAX_HOSTS) delete next[ids[0]];
  names = next;
  notify();
  await plainStore.setJson(KEY, next).catch(() => {});
}

export function hostOs(accountId: string, hostId: number): string | null {
  return names[`${accountId}:${hostId}`] ?? null;
}

function subscribe(listener: () => void) {
  void loadHostOs();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useHostOs(accountId: string, hostId: number): string | null {
  return useSyncExternalStore(subscribe, () => hostOs(accountId, hostId));
}

/** For tests. */
export function resetHostOs(): void {
  names = {};
  loading = null;
}

// Most specific first: Pop!_OS, Zorin and Mint say Ubuntu too, Proxmox says
// Debian, and so on. Same list as core.
const MATCHES: [RegExp, string][] = [
  [/raspbian|raspberry/i, "raspberrypi"],
  [/proxmox|\bpve\b/i, "proxmox"],
  [/truenas|freenas/i, "truenas"],
  [/unraid/i, "unraid"],
  [/openwrt|\blede\b/i, "openwrt"],
  [/pfsense/i, "pfsense"],
  [/opnsense/i, "opnsense"],
  [/pop!?_?os/i, "popos"],
  [/zorin/i, "zorin"],
  [/elementary/i, "elementary"],
  [/mint/i, "mint"],
  [/ubuntu/i, "ubuntu"],
  [/kali/i, "kali"],
  [/deepin/i, "deepin"],
  [/debian/i, "debian"],
  [/qubes/i, "qubes"],
  [/fedora/i, "fedora"],
  [/alpine/i, "alpine"],
  [/rocky/i, "rocky"],
  [/alma/i, "alma"],
  [/centos/i, "centos"],
  [/red ?hat|rhel/i, "redhat"],
  [/suse/i, "opensuse"],
  [/manjaro/i, "manjaro"],
  [/endeavour/i, "endeavouros"],
  [/arch/i, "arch"],
  [/void linux/i, "void"],
  [/solus/i, "solus"],
  [/slackware/i, "slackware"],
  [/nixos/i, "nixos"],
  [/gentoo/i, "gentoo"],
  [/freebsd/i, "freebsd"],
  [/windows/i, "windows"],
  [/mac ?os|os x|darwin/i, "apple"],
];

/** The logo id for an OS name, or null when we have none for it. */
export function osLogoId(os: string | null | undefined): string | null {
  if (!os) return null;
  return MATCHES.find(([pattern]) => pattern.test(os))?.[1] ?? null;
}
