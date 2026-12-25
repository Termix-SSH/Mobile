import { toUserMessage } from "@/core/errors";
import { useEffect, useState } from "react";
import { View } from "react-native";
import * as Clipboard from "expo-clipboard";
import {
  PencilIcon,
  CopyIcon,
  DuplicateIcon,
  TrashIcon,
  PinIcon,
  PinSlashIcon,
  ChecklistIcon,
  ListUnorderedIcon,
} from "@/ui/icons";
import { SSHHost } from "@/types";
import type { HostMetrics } from "@/screens/hosts/navigation/Host";
import { useTerminalSessions } from "@/contexts/TerminalSessionsContext";
import {
  Button,
  Card,
  Segmented,
  Sheet,
  SheetRow,
  StatusDot,
  Text,
} from "@/ui";
import { useThemeColor } from "@/contexts/ThemeContext";
import { toast } from "@/utils/toast";
import {
  useHostActions,
  type HostActionContext,
  type HostActionDef,
} from "@/core/features";
import { hostTone, useHostListPrefs } from "@/core/host-list-prefs";
import {
  ORIGINS,
  ORIGIN_LABELS,
  originInputs,
  originOf,
  planConnection,
  saveOrigin,
  type Blocked,
  type ConnectionOrigin,
} from "@/core/transport";
import { isSshHost } from "@/utils/hosts";
import { deviceWord } from "@/utils/device-word";
import { t } from "@/i18n";

const FIX_LABEL: Record<Exclude<ConnectionOrigin, "auto">, string> = {
  server: t("hosts.hostActionSheet.connectThroughTheServer"),
  device: t("hosts.hostActionSheet.connectFromThis", { deviceWord }),
};

export function HostActionSheet({
  host,
  status,
  metrics,
  visible,
  onClose,
  onEdit,
  onClone,
  onDelete,
  onTogglePin,
  onSelect,
  onAddSubHost,
}: {
  host: SSHHost | null;
  status: "online" | "offline" | "unknown";
  metrics?: HostMetrics;
  visible: boolean;
  onClose: () => void;
  onEdit: (host: SSHHost) => void;
  onClone: (host: SSHHost) => void;
  onDelete: (host: SSHHost) => void;
  /** Shows Pin or Unpin. */
  onTogglePin?: (host: SSHHost) => void;
  /** Shows Select, which starts multi select with this host. */
  onSelect?: (host: SSHHost) => void;
  /** Shows Add sub-host, a new host nested under this one. */
  onAddSubHost?: (host: SSHHost) => void;
}) {
  const { navigateToSessions } = useTerminalSessions();
  const { ctx, actions } = useHostActions();
  const color = useThemeColor();
  const { statusColors } = useHostListPrefs();
  const iconColor = color("fg-dim");
  const accountId = ctx.account.id;
  const [origin, setOrigin] = useState<ConnectionOrigin | null>(null);
  const [blocked, setBlocked] = useState<
    (Blocked & { retry: () => void }) | null
  >(null);

  // Only a linked server's SSH hosts can pick where they connect from.
  const picksOrigin =
    !!host && ctx.account.kind === "server" && isSshHost(host);

  useEffect(() => {
    setBlocked(null);
    if (!visible || !host || !picksOrigin) return;
    let live = true;
    originOf(accountId, host).then((o) => live && setOrigin(o));
    return () => {
      live = false;
    };
  }, [visible, host, picksOrigin, accountId]);

  if (!host) return null;

  const changeOrigin = async (next: ConnectionOrigin) => {
    setOrigin(next);
    setBlocked(null);
    try {
      await saveOrigin(accountId, host.id, next);
    } catch (err) {
      toast.error(
        t("hosts.hostActionSheet.couldNotSaveHowThis"),
        err instanceof Error ? err.message : undefined,
      );
    }
  };

  const originNote =
    picksOrigin && origin
      ? planConnection(origin, originInputs(accountId, true, host)).blocked
          ?.reason
      : undefined;

  const runAction = async (action: HostActionDef) => {
    let wasBlocked = false;
    const actionCtx: HostActionContext = {
      ...ctx,
      openSession: async (type, opts) => {
        const result = await navigateToSessions(host, type, {
          ...opts,
          quiet: true,
        });
        if (result) {
          wasBlocked = true;
          setBlocked({ ...result, retry: () => void runAction(action) });
        }
      },
      close: onClose,
    };
    try {
      await action.run(host, actionCtx);
    } catch (error) {
      toast.error(toUserMessage(error));
    }
    if (!wasBlocked) onClose();
  };

  const available = actions.filter((a) => a.isAvailable(host, ctx));
  const connectActions = available.filter((a) => a.group === "connect");
  const manageActions = available.filter((a) => a.group === "manage");

  const copyAddress = async () => {
    await Clipboard.setStringAsync(
      `${host.username ? `${host.username}@` : ""}${host.ip}`,
    );
    toast.success(t("hosts.hostActionSheet.addressCopied"));
    onClose();
  };

  const tone = hostTone(status, statusColors);
  const facts = [
    `${host.username ? `${host.username}@` : ""}${host.ip}${host.port ? `:${host.port}` : ""}`,
    status === "online" && metrics?.cpu != null
      ? t("hosts.hostActionSheet.cpu", { value: Math.round(metrics.cpu) })
      : null,
    status === "online" && metrics?.ram != null
      ? t("hosts.hostActionSheet.ram", { value: Math.round(metrics.ram) })
      : null,
  ].filter(Boolean);

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={host.name}
      description={facts.join(" | ")}
      icon={<StatusDot tone={tone} />}
      scroll
    >
      {picksOrigin && origin ? (
        <View className="gap-2 px-3 py-2">
          <Text className="text-small text-fg-dim">
            {t("hosts.hostActionSheet.connectFrom")}
          </Text>
          <Segmented<ConnectionOrigin>
            options={ORIGINS.map((id) => ({
              value: id,
              label: ORIGIN_LABELS[id],
            }))}
            value={origin}
            onChange={changeOrigin}
          />
          {originNote ? (
            <Text className="text-small text-fg-dim">{originNote}</Text>
          ) : null}
        </View>
      ) : null}

      {blocked ? (
        <View className="p-3">
          <Card>
            <View className="gap-2 p-3">
              <Text className="text-normal">{blocked.reason}</Text>
              <View className="flex-row flex-wrap gap-2">
                {blocked.fix && blocked.fix !== "auto" ? (
                  <Button
                    onPress={async () => {
                      const retry = blocked.retry;
                      await changeOrigin(blocked.fix!);
                      retry();
                    }}
                  >
                    {FIX_LABEL[blocked.fix]}
                  </Button>
                ) : null}
                <Button variant="normal" onPress={() => setBlocked(null)}>
                  {t("hosts.hostActionSheet.dismiss")}
                </Button>
              </View>
            </View>
          </Card>
        </View>
      ) : null}

      {/* Connection actions (SSH features + protocols) */}
      {[...connectActions, ...manageActions].map((action) => {
        const Icon = action.icon;
        return (
          <SheetRow
            key={action.id}
            icon={<Icon color={iconColor} />}
            label={action.label}
            onPress={() => void runAction(action)}
          />
        );
      })}
      {onTogglePin && !host.shared ? (
        <SheetRow
          icon={
            host.pin ? (
              <PinSlashIcon color={iconColor} />
            ) : (
              <PinIcon color={iconColor} />
            )
          }
          label={
            host.pin
              ? t("hosts.hostActionSheet.unpin")
              : t("hosts.hostActionSheet.pinToHome")
          }
          onPress={() => {
            onTogglePin(host);
            onClose();
          }}
        />
      ) : null}
      {onSelect ? (
        <SheetRow
          icon={<ChecklistIcon color={iconColor} />}
          label={t("hosts.hostActionSheet.select")}
          onPress={() => {
            onSelect(host);
            onClose();
          }}
        />
      ) : null}
      <SheetRow
        icon={<PencilIcon color={iconColor} />}
        label={t("hosts.hostActionSheet.editHost")}
        onPress={() => {
          onEdit(host);
          onClose();
        }}
      />
      <SheetRow
        icon={<CopyIcon color={iconColor} />}
        label={t("hosts.hostActionSheet.copyAddress")}
        onPress={copyAddress}
      />
      {onAddSubHost && !host.shared ? (
        <SheetRow
          icon={<ListUnorderedIcon color={iconColor} />}
          label={t("hosts.hostActionSheet.addSubHost")}
          onPress={() => {
            onAddSubHost(host);
            onClose();
          }}
        />
      ) : null}
      <SheetRow
        icon={<DuplicateIcon color={iconColor} />}
        label={t("hosts.hostActionSheet.cloneHost")}
        onPress={() => {
          onClone(host);
          onClose();
        }}
      />
      <SheetRow
        icon={<TrashIcon color={color("error")} />}
        label={t("hosts.hostActionSheet.deleteHost")}
        destructive
        onPress={() => {
          onDelete(host);
          onClose();
        }}
      />
    </Sheet>
  );
}
