import axios from "axios";
import type { AccountClient } from "../AccountClient";
import { ApiError } from "../errors";
import {
  buildPluginHostSettings,
  flattenPluginSettings,
} from "../compat/api-compat";
import type { SSHHost, SSHHostData } from "@/types/index";
import type { HostBulkUpdate } from "@/core/data/types";
import { t } from "@/i18n";

/**
 * What a host save clears on the server when it is left out, and the app has
 * no fields for.
 */
const KEPT_FIELDS = [
  "useSocks5",
  "socks5Host",
  "socks5Port",
  "socks5Username",
  "socks5ProxyChain",
  "portKnockSequence",
  "connectionOrigin",
  "statusCheckEnabled",
  "statusCheckInterval",
  "shareSshAuth",
];
const FLAGS = new Set(["useSocks5", "statusCheckEnabled", "shareSshAuth"]);

/** Those fields of a saved host, to send back as they are. */
function keptFields(saved: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of KEPT_FIELDS) {
    const value = saved[key];
    if (value === undefined || value === null) continue;
    out[key] = FLAGS.has(key) ? Boolean(value) : value;
  }
  // The main protocol of a host without SSH.
  if (saved.connectionType && saved.connectionType !== "ssh") {
    out.connectionType = saved.connectionType;
  }
  return out;
}

export function createHostsApi(c: AccountClient) {
  function normalizeJumpHosts(value: unknown): { hostId: number }[] {
    const raw =
      typeof value === "string"
        ? (() => {
            try {
              return JSON.parse(value);
            } catch {
              return [];
            }
          })()
        : value;

    if (!Array.isArray(raw)) return [];

    return raw
      .map((item) => {
        const hostId = Number((item as { hostId?: unknown })?.hostId);
        return Number.isFinite(hostId) ? { hostId } : null;
      })
      .filter((item): item is { hostId: number } => item !== null);
  }

  function normalizeSSHHost(host: SSHHost): SSHHost {
    const flat = flattenPluginSettings(host as SSHHost & Record<string, any>);
    let sshOptions: unknown = (host as { sshOptions?: unknown }).sshOptions;
    if (typeof sshOptions === "string") {
      try {
        sshOptions = JSON.parse(sshOptions);
      } catch {
        sshOptions = undefined;
      }
    }
    const parent = Number((host as { parentHostId?: unknown }).parentHostId);
    return {
      ...flat,
      parentHostId: Number.isInteger(parent) && parent > 0 ? parent : null,
      sshOptions:
        sshOptions && typeof sshOptions === "object"
          ? (sshOptions as Record<string, unknown>)
          : undefined,
      jumpHosts: normalizeJumpHosts(
        (host as { jumpHosts?: unknown }).jumpHosts,
      ),
    };
  }

  /**
   * 2.9 keeps per host feature switches in plugin settings, not on the host
   * row, so a host save has to write them separately.
   */
  async function writePluginHostSettings(
    hostId: number,
    hostData: SSHHostData,
    saved?: Record<string, unknown>,
  ): Promise<void> {
    if (c.apiGeneration !== "plugin" || !Number.isFinite(hostId)) return;

    // Only send what changed, so untouched keys keep following host defaults.
    const host =
      saved ??
      (await c.http.host.get(`/db/host/${hostId}`).then(
        (response) => response.data,
        () => null,
      ));
    const current: Record<
      string,
      Record<string, unknown>
    > = host?.pluginSettings ?? {};
    const same = (a: unknown, b: unknown) => {
      const parse = (v: unknown) => {
        if (typeof v !== "string") return v;
        try {
          return JSON.parse(v);
        } catch {
          return v;
        }
      };
      return (
        JSON.stringify(parse(a) ?? null) === JSON.stringify(parse(b) ?? null)
      );
    };

    // Plugin 1.2.0+ keeps tunnels in its own table, written below.
    const savedTunnels = c.supportsSavedTunnels();
    const entries = Object.entries(
      buildPluginHostSettings(hostData as Record<string, any>, {
        savedTunnels,
      }),
    )
      .filter(([pluginId]) => c.isPluginEnabled(pluginId))
      .map(([pluginId, values]): [string, Record<string, unknown>] => {
        const existing = current[pluginId];
        if (!existing) return [pluginId, values];
        const changed: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(values)) {
          if (!same(existing[key], value)) changed[key] = value;
        }
        return [pluginId, changed];
      })
      .filter(([, values]) => Object.keys(values).length > 0);

    const results = await Promise.allSettled(
      entries.map(([pluginId, values]) =>
        c.http.auth.put(`/plugins/${pluginId}/settings/host/${hostId}`, values),
      ),
    );

    const failures: string[] = [];
    if (savedTunnels && Array.isArray(hostData.tunnelConnections)) {
      try {
        await c.api.tunnels.putSavedTunnels(hostId, hostData.tunnelConnections);
      } catch (err) {
        failures.push(`tunnels: ${(err as Error)?.message}`);
      }
    }
    results.forEach((result, i) => {
      if (result.status !== "rejected") return;
      const err = result.reason;
      const status = axios.isAxiosError(err) ? err.response?.status : undefined;
      // Missing or disabled plugin: nothing to save for it.
      if (status === 404 || status === 503) return;
      const data = axios.isAxiosError(err) ? (err.response?.data as any) : null;
      const detail = data?.errors
        ? Object.values(data.errors).join(", ")
        : data?.error || (err as Error)?.message;
      failures.push(`${entries[i][0]}: ${detail}`);
    });

    if (failures.length > 0) {
      throw new ApiError(
        t("api.modules.hosts.hostSavedButSomeSettings", {
          value: failures.join("; "),
        }),
        400,
        "PLUGIN_SETTINGS_FAILED",
      );
    }
  }

  async function finishHostSave(
    saved: SSHHost,
    hostData: SSHHostData,
    before?: { id: number; host: Record<string, unknown> },
  ): Promise<SSHHost> {
    if (c.apiGeneration !== "plugin") return saved;
    const hostId = Number(saved?.id ?? before?.id);
    await writePluginHostSettings(hostId, hostData, before?.host);
    try {
      const response = await c.http.host.get(`/db/host/${hostId}`);
      return normalizeSSHHost(response.data);
    } catch {
      return saved;
    }
  }

  function normalizeSSHHostResponse(data: unknown): SSHHost[] | null {
    const hosts = Array.isArray(data)
      ? data
      : Array.isArray((data as { hosts?: unknown } | null)?.hosts)
        ? (data as { hosts: SSHHost[] }).hosts
        : null;

    return hosts?.map(normalizeSSHHost) ?? null;
  }

  async function getSSHHosts(): Promise<SSHHost[]> {
    let lastError: unknown;

    for (const baseURL of c.hostBaseCandidates()) {
      const candidateApi = c.createHttp(baseURL, "SSH_HOST");

      try {
        const response = await candidateApi.get("/db/host", {
          headers: { "Cache-Control": "no-cache" },
        });
        const hosts = normalizeSSHHostResponse(response.data);
        if (hosts) {
          c.http.host = candidateApi;
          return hosts;
        }
        lastError = new Error(
          t("api.modules.hosts.unexpectedHostResponseFrom", { baseURL }),
        );
      } catch (error) {
        lastError = error;
        if (
          axios.isAxiosError(error) &&
          [401, 403].includes(error.response?.status ?? 0)
        )
          break;
      }
    }

    c.fail(lastError, "fetch SSH hosts");
  }

  /** The body of a host save, the same for a new and a saved host. */
  function hostBody(hostData: SSHHostData): Record<string, unknown> {
    return {
      name: hostData.name || "",
      ip: hostData.ip,
      port: parseInt(hostData.port.toString()) || 22,
      username: hostData.username,
      folder: hostData.folder || "",
      // Sent only when set: the server clears the parent when folder comes alone.
      ...(hostData.parentHostId !== undefined
        ? { parentHostId: hostData.parentHostId }
        : {}),
      tags: hostData.tags || [],
      pin: Boolean(hostData.pin),
      ...(hostData.color !== undefined ? { color: hostData.color } : {}),
      ...(hostData.icon !== undefined ? { icon: hostData.icon } : {}),
      authType: hostData.authType,
      password: hostData.authType === "password" ? hostData.password : null,
      key: hostData.authType === "key" ? hostData.key : null,
      keyPassword: hostData.authType === "key" ? hostData.keyPassword : null,
      keyType: hostData.authType === "key" ? hostData.keyType : null,
      credentialId:
        hostData.authType === "credential" ? hostData.credentialId : null,
      overrideCredentialUsername: Boolean(hostData.overrideCredentialUsername),
      enableTerminal: Boolean(hostData.enableTerminal),
      enableTunnel: Boolean(hostData.enableTunnel),
      enableFileManager: Boolean(hostData.enableFileManager),
      defaultPath: hostData.enableFileManager
        ? hostData.defaultPath || "/"
        : "",
      tunnelConnections: hostData.enableTunnel
        ? hostData.tunnelConnections || []
        : [],
      jumpHosts: hostData.jumpHosts || [],
      quickActions: hostData.quickActions || [],
      statsConfig: hostData.statsConfig
        ? typeof hostData.statsConfig === "string"
          ? hostData.statsConfig
          : JSON.stringify(hostData.statsConfig)
        : null,
      terminalConfig: hostData.terminalConfig || null,
      ...(hostData.sudoPassword !== undefined
        ? { sudoPassword: hostData.sudoPassword || null }
        : {}),
      ...(hostData.sshOptions !== undefined
        ? { sshOptions: hostData.sshOptions }
        : {}),
      forceKeyboardInteractive: Boolean(hostData.forceKeyboardInteractive),
      ...buildProtocolFields(hostData),
    };
  }

  async function createSSHHost(hostData: SSHHostData): Promise<SSHHost> {
    try {
      const response = await c.http.host.post("/db/host", hostBody(hostData));
      return await finishHostSave(response.data, hostData);
    } catch (error) {
      c.fail(error, "create SSH host");
    }
  }

  /**
   * Modern multi-protocol fields shared by create/update. Only included when the
   * caller provides them so legacy SSH-only payloads are unchanged. SSH defaults
   * to enabled when no protocol flags are specified.
   */
  function buildProtocolFields(hostData: SSHHostData): Record<string, unknown> {
    const anyProtocol =
      hostData.enableSsh !== undefined ||
      hostData.enableRdp ||
      hostData.enableVnc ||
      hostData.enableTelnet;
    return {
      enableSsh: anyProtocol ? Boolean(hostData.enableSsh) : true,
      enableRdp: Boolean(hostData.enableRdp),
      enableVnc: Boolean(hostData.enableVnc),
      enableTelnet: Boolean(hostData.enableTelnet),
      enableDocker: Boolean(hostData.enableDocker),
      notes: hostData.notes ?? "",
      macAddress: hostData.macAddress?.trim() || null,
      rdpUser: hostData.enableRdp ? (hostData.rdpUser ?? null) : null,
      rdpPassword: hostData.enableRdp ? (hostData.rdpPassword ?? null) : null,
      rdpDomain: hostData.enableRdp ? (hostData.rdpDomain ?? null) : null,
      rdpPort: hostData.enableRdp ? (hostData.rdpPort ?? null) : null,
      vncUser: hostData.enableVnc ? (hostData.vncUser ?? null) : null,
      vncPassword: hostData.enableVnc ? (hostData.vncPassword ?? null) : null,
      vncPort: hostData.enableVnc ? (hostData.vncPort ?? null) : null,
      telnetUser: hostData.enableTelnet ? (hostData.telnetUser ?? null) : null,
      telnetPassword: hostData.enableTelnet
        ? (hostData.telnetPassword ?? null)
        : null,
      telnetPort: hostData.enableTelnet ? (hostData.telnetPort ?? null) : null,
      ...fileLoginFields(hostData),
    };
  }

  /** The logins as the flat fields the server takes, like RDP and VNC above. */
  function fileLoginFields(hostData: SSHHostData): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    for (const [id, login] of Object.entries(hostData.fileLogins ?? {})) {
      out[`${id}AuthType`] = login.authType;
      out[`${id}User`] = login.username;
      // The server keeps the saved password when this is null.
      out[`${id}Password`] = login.password || null;
    }
    return out;
  }

  async function updateSSHHost(
    hostId: number,
    hostData: SSHHostData,
  ): Promise<SSHHost> {
    try {
      const { data: host } = await c.http.host.get(`/db/host/${hostId}`);
      const kept = keptFields(host ?? {});
      if (hostData.enableSsh) delete kept.connectionType;
      const response = await c.http.host.put(`/db/host/${hostId}`, {
        ...kept,
        ...hostBody(hostData),
      });
      return await finishHostSave(response.data, hostData, {
        id: hostId,
        host: host ?? {},
      });
    } catch (error) {
      c.fail(error, "update SSH host");
    }
  }

  async function reorderHosts(
    positions: { id: number; sortOrder: number }[],
  ): Promise<void> {
    try {
      await c.http.host.put("/reorder", { positions });
    } catch (error) {
      c.fail(error, "reorder hosts");
    }
  }

  async function bulkUpdateHosts(
    hostIds: number[],
    updates: HostBulkUpdate,
  ): Promise<void> {
    try {
      await c.http.host.patch("/bulk-update", { hostIds, updates });
    } catch (error) {
      c.fail(error, "update hosts");
    }
  }

  async function deleteSSHHost(hostId: number): Promise<any> {
    try {
      const response = await c.http.host.delete(`/db/host/${hostId}`);
      return response.data;
    } catch (error) {
      c.fail(error, "delete SSH host");
    }
  }

  /**
   * Saves where the mobile app connects this host from. False when the server
   * can't keep it: an older ssh-terminal plugin, or no edit access.
   */
  async function setConnectFrom(
    hostId: number,
    connectFrom: string,
  ): Promise<boolean> {
    if (c.apiGeneration !== "plugin" || !c.isPluginEnabled("ssh-terminal")) {
      return false;
    }
    try {
      await c.http.auth.put(`/plugins/ssh-terminal/settings/host/${hostId}`, {
        connectFrom,
      });
      return true;
    } catch (err) {
      const status = axios.isAxiosError(err) ? err.response?.status : undefined;
      if (status && [400, 403, 404, 503].includes(status)) return false;
      throw err;
    }
  }

  return {
    normalizeSSHHost,
    setConnectFrom,
    getSSHHosts,
    createSSHHost,
    updateSSHHost,
    reorderHosts,
    bulkUpdateHosts,
    deleteSSHHost,
  };
}
