import type { FormDefaults } from "@/core/hosts/defaults/form";
import type {
  HostEditorSectionDef,
  HostFormValues,
  HostToggleDef,
} from "@/core/features/types";
import type { AuthType, JumpHostData, SSHHost, SSHHostData } from "@/types";
import { t as tr } from "@/i18n";

/** The parts of the host editor the screen owns. Sections keep their own values. */
export interface HostEditorForm {
  name: string;
  ip: string;
  port: string;
  folder: string;
  /** Set when the host sits under another host instead of a folder. */
  parentHostId: number | null;
  tags: string[];
  pin: boolean;
  notes: string;
  color: string | null;
  icon: string | null;
  enableSsh: boolean;
  username: string;
  authType: AuthType;
  vaultProfileId: number | null;
  password: string;
  key: string;
  keyPassword: string;
  credentialId?: number;
  sudoPassword: string;
  jumpHosts: number[];
  /** Every host switch from the registry, by key. */
  toggles: Record<string, boolean>;
}

export const EMPTY_FORM: HostEditorForm = {
  name: "",
  ip: "",
  port: "22",
  folder: "",
  parentHostId: null,
  tags: [],
  pin: false,
  notes: "",
  color: null,
  icon: null,
  enableSsh: true,
  username: "",
  authType: "password",
  vaultProfileId: null,
  password: "",
  key: "",
  keyPassword: "",
  credentialId: undefined,
  sudoPassword: "",
  jumpHosts: [],
  toggles: {},
};

/** Sign ins that pick one of the server's certificate profiles. */
export function usesCertProfile(authType: string): boolean {
  return authType === "ssh-cert" || authType === "vault";
}

function vaultProfileOf(source: Partial<SSHHost>): number | null {
  const id = Number(source.pluginSettings?.vault?.profileId);
  return Number.isFinite(id) && id > 0 ? id : null;
}

/** Switch values for a host, or what a new host starts with. */
export function togglesFrom(
  toggles: HostToggleDef[],
  source: Partial<SSHHost> | null | undefined,
): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  for (const toggle of toggles) {
    const value = (source as Record<string, unknown> | null | undefined)?.[
      toggle.key
    ];
    out[toggle.key] =
      typeof value === "boolean" ? value : (toggle.defaultOn ?? false);
  }
  return out;
}

/** Fills the form from a saved host (with its secrets) or a draft. */
export function formFromHost(
  source: Partial<SSHHost> | null | undefined,
  toggles: HostToggleDef[],
): HostEditorForm {
  if (!source) return { ...EMPTY_FORM, toggles: togglesFrom(toggles, null) };
  return {
    name: source.name ?? "",
    ip: source.ip ?? "",
    port: String(source.port || source.sshPort || 22),
    folder: source.parentHostId ? "" : (source.folder ?? ""),
    parentHostId: source.parentHostId ?? null,
    tags: [...(source.tags ?? [])],
    pin: !!source.pin,
    notes: source.notes ?? "",
    color: source.color ?? null,
    icon: source.icon ?? null,
    enableSsh: source.enableSsh !== false,
    username: source.username ?? "",
    authType: (source.authType ?? "password") as AuthType,
    vaultProfileId: vaultProfileOf(source),
    password: source.password ?? "",
    key: typeof source.key === "string" ? source.key : "",
    keyPassword: source.keyPassword ?? "",
    credentialId: source.credentialId,
    sudoPassword: source.sudoPassword ?? "",
    jumpHosts: (source.jumpHosts ?? [])
      .map((jump) => Number(jump.hostId))
      .filter((id) => Number.isFinite(id)),
    toggles: togglesFrom(toggles, source),
  };
}

/** What just loaded, with the fields changed since `first` left as typed. */
export function keepEdits<T extends object>(loaded: T, now: T, first: T): T {
  const out = { ...loaded };
  for (const key of Object.keys(now) as (keyof T)[]) {
    if (JSON.stringify(now[key]) !== JSON.stringify(first[key])) {
      out[key] = now[key];
    }
  }
  return out;
}

/** Applies host defaults to a new host's form, keeping what the user typed. */
export function applyFormDefaults(
  form: HostEditorForm,
  found: FormDefaults,
  previous: FormDefaults,
): HostEditorForm {
  const untouched = <T>(current: T, before: T | undefined, empty: T) =>
    current === empty || (before !== undefined && current === before);
  const next = { ...form };
  if (untouched(form.username, previous.username, "")) {
    next.username = found.username ?? "";
  }
  const prevPort = previous.port !== undefined ? String(previous.port) : "22";
  if (untouched(form.port, prevPort, "")) {
    next.port = String(found.port ?? 22);
  }
  if (
    found.authType &&
    untouched(form.authType, previous.authType as AuthType, "password")
  ) {
    next.authType = found.authType as AuthType;
    next.credentialId = found.credentialId ?? next.credentialId;
  }
  return next;
}

/** The sections that show for these switches. */
export function visibleSections(
  sections: HostEditorSectionDef[],
  form: Pick<HostEditorForm, "enableSsh" | "toggles">,
): HostEditorSectionDef[] {
  return sections.filter((section) => {
    if (section.group === "ssh" && !form.enableSsh) return false;
    if (section.toggle && !form.toggles[section.toggle]) return false;
    return true;
  });
}

const GROUP_ORDER: Record<HostEditorSectionDef["group"], number> = {
  host: 0,
  ssh: 1,
  protocol: 2,
  feature: 3,
};

export function sortSections(
  sections: HostEditorSectionDef[],
): HostEditorSectionDef[] {
  return [...sections].sort(
    (a, b) => GROUP_ORDER[a.group] - GROUP_ORDER[b.group] || a.order - b.order,
  );
}

const PORT = (value: string) => {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 && n <= 65535;
};

/** What stops a save, in plain words, by the field it belongs under. */
export interface FormErrors {
  ip?: string;
  port?: string;
  protocol?: string;
  username?: string;
  credential?: string;
}

/** Protocols set up on the web that the phone doesn't show. */
const WEB_ONLY_PROTOCOLS: [feature: string, key: string][] = [
  ["remote-desktop", "enableArd"],
  ["remote-desktop", "enableRustdesk"],
  ["remote-desktop", "enableMoonlight"],
  ["web-endpoint", "enableWebUi"],
  // The phone edits these only with a server that has them.
  ["file-manager", "enableFtp"],
  ["file-manager", "enableWebdav"],
  ["file-manager", "enableSmb"],
];

/** True when a saved host uses a protocol only the web app can edit. */
export function hasWebOnlyProtocol(
  host: Pick<SSHHost, "pluginSettings"> | null | undefined,
): boolean {
  return WEB_ONLY_PROTOCOLS.some(
    ([feature, key]) => host?.pluginSettings?.[feature]?.[key] === true,
  );
}

export function formErrors(
  form: HostEditorForm,
  toggles: HostToggleDef[],
  host?: Pick<SSHHost, "pluginSettings"> | null,
): FormErrors {
  const errors: FormErrors = {};
  if (!form.ip.trim())
    errors.ip = tr("hosts.editor.model.enterTheHostSAddress");
  else if (/\s/.test(form.ip.trim()))
    errors.ip = tr("hosts.editor.model.theAddressCanTHave");
  if (form.port && !PORT(form.port))
    errors.port = tr("hosts.editor.model.portMustBeFrom1");
  const protocolOn =
    form.enableSsh ||
    toggles.some((t) => t.group === "protocol" && form.toggles[t.key]) ||
    hasWebOnlyProtocol(host);
  if (!protocolOn) errors.protocol = tr("hosts.editor.model.turnOnAtLeastOne");
  if (form.enableSsh) {
    if (
      form.authType !== "none" &&
      form.authType !== "credential" &&
      !form.username.trim()
    )
      errors.username = tr("hosts.editor.model.enterTheSshUsername");
    if (form.authType === "credential" && !form.credentialId)
      errors.credential = tr("hosts.editor.model.pickACredential");
  }
  return errors;
}

/** Whether a host can be a jump host for this one without a loop. */
export function canJumpThrough(
  candidate: SSHHost,
  selfId: number | undefined,
  byId: Map<number, SSHHost>,
): boolean {
  if (candidate.id === selfId) return false;
  if (selfId === undefined) return true;
  const seen = new Set<number>();
  const walk = (host: SSHHost | undefined): boolean => {
    if (!host || seen.has(host.id)) return true;
    seen.add(host.id);
    for (const jump of host.jumpHosts ?? []) {
      if (jump.hostId === selfId) return false;
      if (!walk(byId.get(jump.hostId))) return false;
    }
    return true;
  };
  return walk(candidate);
}

/**
 * Hosts the given ones can go under: not shared, not one of them and not one
 * of their own sub-hosts, like core's parent check.
 */
export function parentChoices(hosts: SSHHost[], moving: number[]): SSHHost[] {
  const children = new Map<number, number[]>();
  for (const host of hosts) {
    if (host.parentHostId == null) continue;
    const list = children.get(host.parentHostId) ?? [];
    list.push(host.id);
    children.set(host.parentHostId, list);
  }
  const blocked = new Set<number>();
  const stack = [...moving];
  while (stack.length > 0) {
    const id = stack.pop()!;
    if (blocked.has(id)) continue;
    blocked.add(id);
    stack.push(...(children.get(id) ?? []));
  }
  return hosts.filter((host) => !host.shared && !blocked.has(host.id));
}

/** The folder whose defaults a host under `parentHostId` follows. */
export function folderUnder(
  hosts: SSHHost[],
  parentHostId: number | null,
): string {
  const byId = new Map(hosts.map((host) => [host.id, host]));
  const seen = new Set<number>();
  let current = parentHostId;
  while (current != null && !seen.has(current)) {
    seen.add(current);
    const host = byId.get(current);
    if (!host) return "";
    if (host.folder && !host.parentHostId) return host.folder;
    current = host.parentHostId ?? null;
  }
  return "";
}

export interface PayloadInputs {
  form: HostEditorForm;
  host: SSHHost | null;
  toggles: HostToggleDef[];
  sections: HostEditorSectionDef[];
  sectionValues: Record<string, HostFormValues>;
  /** What the new host form was filled with from the defaults. */
  filledDefaults: FormDefaults;
  /** The sudo password the host had when the editor opened. */
  savedSudo: string;
}

/** The host to save. Fields the editor does not show keep their saved value. */
export function payloadFromForm({
  form,
  host,
  toggles,
  sections,
  sectionValues,
  filledDefaults,
  savedSudo,
}: PayloadInputs): SSHHostData {
  const isEdit = !!host;
  const auth = form.authType;
  const payload: SSHHostData = {
    name: form.name.trim() || form.ip.trim(),
    ip: form.ip.trim(),
    port: parseInt(form.port, 10) || 22,
    username: form.username.trim(),
    folder: form.parentHostId ? "" : form.folder.trim(),
    parentHostId: form.parentHostId,
    tags: form.tags,
    pin: form.pin,
    notes: form.notes,
    color: form.color,
    icon: form.icon,
    authType: auth,
    vaultProfileId: usesCertProfile(auth) ? form.vaultProfileId : undefined,
    password: auth === "password" ? form.password : undefined,
    key: auth === "key" ? form.key : undefined,
    // A key that is not shown stays as it is, and so does its passphrase.
    keyPassword:
      auth === "key" && (form.key || !isEdit) ? form.keyPassword : undefined,
    credentialId: auth === "credential" ? form.credentialId : undefined,
    jumpHosts: form.jumpHosts.map((hostId): JumpHostData => ({ hostId })),
    enableSsh: form.enableSsh,
    // Not edited here; kept as they are.
    quickActions: host?.quickActions,
    statsConfig: host?.statsConfig,
    terminalConfig: host?.terminalConfig,
    overrideCredentialUsername: host?.overrideCredentialUsername,
    forceKeyboardInteractive: host?.forceKeyboardInteractive,
    tunnelConnections: host?.tunnelConnections ?? [],
    defaultPath: host?.defaultPath ?? "/",
    macAddress: host?.macAddress ?? "",
  };
  for (const toggle of toggles) {
    (payload as unknown as Record<string, unknown>)[toggle.key] =
      !!form.toggles[toggle.key];
  }
  // Values still as the defaults filled them are left out, so the host
  // follows the defaults of the folder it ends up in.
  if (!isEdit) {
    if (
      filledDefaults.username !== undefined &&
      payload.username === filledDefaults.username
    ) {
      payload.username = "";
    }
    if (
      filledDefaults.port !== undefined &&
      payload.port === filledDefaults.port
    ) {
      payload.port = 0;
    }
  }
  // Only sent when changed, so a host whose secret the phone can't read keeps it.
  if (form.enableSsh && form.sudoPassword !== savedSudo) {
    payload.sudoPassword = form.sudoPassword;
  }
  for (const section of sections) {
    const value = sectionValues[section.id];
    if (value) section.editor.write(value, payload);
  }
  return payload;
}
