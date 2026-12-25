import type { DataRepositories } from "@/core/data/types";
import type { SSHHost } from "@/types";
import { useConfirm } from "@/ui";
import { remoteFileFields } from "@/utils/hosts";
import { toast } from "@/utils/toast";
import { t as tr } from "@/i18n";
import { toUserMessage } from "@/core/errors";

/** What a host's menu can change, with a toast about how it went. */
export function useHostWrites(repos: DataRepositories) {
  const confirm = useConfirm();
  const togglePin = async (host: SSHHost) => {
    try {
      await repos.hosts.bulkUpdate([host.id], { pin: !host.pin });
    } catch (e: any) {
      toast.error(toUserMessage(e, tr("hosts.couldNotPinTheHost")));
    }
  };

  /** Asks first. True when the host is gone. */
  const remove = async (host: SSHHost): Promise<boolean> => {
    const ok = await confirm({
      title: tr("hosts.deleteHosts", { count: 1 }),
      description: host.name || host.ip,
      confirmLabel: tr("hosts.delete2"),
    });
    if (!ok) return false;
    try {
      await repos.hosts.remove(host.id);
      toast.success(tr("hosts.deleted", { name: host.name }));
      return true;
    } catch (e: any) {
      toast.error(toUserMessage(e, tr("hosts.failedToDeleteHost")));
      return false;
    }
  };

  const clone = async (host: SSHHost) => {
    // Tunnels go along as tunnelConnections.
    const { tunnels: _, ...pluginSettings } = host.pluginSettings ?? {};
    try {
      await repos.hosts.create({
        name: tr("hosts.copyName", { name: host.name }),
        ip: host.ip,
        port: host.port,
        username: host.username,
        folder: host.folder,
        parentHostId: host.shared ? null : (host.parentHostId ?? null),
        tags: host.tags ?? [],
        pin: false,
        authType: host.authType,
        password: host.password,
        key: host.key,
        keyPassword: host.keyPassword,
        keyType: host.keyType,
        credentialId: host.credentialId ?? null,
        overrideCredentialUsername: host.overrideCredentialUsername,
        enableSsh: host.enableSsh,
        enableRdp: host.enableRdp,
        enableVnc: host.enableVnc,
        enableTelnet: host.enableTelnet,
        ...remoteFileFields(host),
        // What features keep for a host, like its login profile.
        pluginSettingsPatch: pluginSettings,
        enableTerminal: host.enableTerminal,
        enableTunnel: host.enableTunnel,
        enableFileManager: host.enableFileManager,
        enableDocker: host.enableDocker,
        enableServices: host.enableServices,
        defaultPath: host.defaultPath ?? "/",
        jumpHosts: host.jumpHosts ?? [],
        forceKeyboardInteractive: host.forceKeyboardInteractive,
        tunnelConnections: host.tunnelConnections ?? [],
        notes: host.notes,
        color: host.color,
        icon: host.icon,
        macAddress: host.macAddress,
        quickActions: host.quickActions,
        sudoPassword: host.sudoPassword,
        sshOptions: host.sshOptions,
        rdpUser: host.rdpUser,
        rdpPassword: host.rdpPassword,
        rdpDomain: host.rdpDomain,
        rdpPort: host.rdpPort,
        vncUser: host.vncUser,
        vncPassword: host.vncPassword,
        vncPort: host.vncPort,
        telnetUser: host.telnetUser,
        telnetPassword: host.telnetPassword,
        telnetPort: host.telnetPort,
        statsConfig: host.statsConfig,
        terminalConfig: host.terminalConfig,
      } as any);
      toast.success(tr("hosts.cloned", { name: host.name }));
    } catch (e: any) {
      toast.error(toUserMessage(e, tr("hosts.failedToCloneHost")));
    }
  };

  return { togglePin, remove, clone };
}
