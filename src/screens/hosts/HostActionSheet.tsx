import { useEffect, useState } from "react";
import { View, ScrollView } from "react-native";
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
import { Button, Sheet, SheetRow, Tabs, Text } from "@/ui";
import { useThemeColor } from "@/contexts/ThemeContext";
import { toast } from "@/utils/toast";
import {
  useHostActions,
  type HostActionContext,
  type HostActionDef,
} from "@/core/features";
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
  const iconColor = color("foreground");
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
      ? planConnection(origin, originInputs(accountId, true)).blocked?.reason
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
    await action.run(host, actionCtx);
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

  const dotColor =
    status === "online"
      ? color("success")
      : status === "offline"
        ? color("destructive")
        : color("muted-foreground");

  return (
    <Sheet visible={visible} onClose={onClose}>
      {/* Header */}
      <View className="flex-row items-center gap-2.5 border-b border-border px-4 pb-3 pt-2">
        <View
          style={{ backgroundColor: dotColor }}
          className="h-2.5 w-2.5 rounded-full"
        />
        <View className="min-w-0 flex-1">
          <Text
            weight="bold"
            className="text-sm text-foreground"
            numberOfLines={1}
          >
            {host.name}
          </Text>
          <Text className="text-xs text-muted-foreground" numberOfLines={1}>
            {host.username ? `${host.username}@` : ""}
            {host.ip}
            {host.port ? `:${host.port}` : ""}
          </Text>
        </View>
        {status === "online" &&
        metrics &&
        (metrics.cpu != null || metrics.ram != null) ? (
          <View className="shrink-0 items-end">
            {metrics.cpu != null ? (
              <Text className="text-2xs text-muted-foreground">
                {t("hosts.hostActionSheet.cpu", {
                  value: Math.round(metrics.cpu),
                })}
              </Text>
            ) : null}
            {metrics.ram != null ? (
              <Text className="text-2xs text-muted-foreground">
                {t("hosts.hostActionSheet.ram", {
                  value: Math.round(metrics.ram),
                })}
              </Text>
            ) : null}
          </View>
        ) : null}
      </View>

      {picksOrigin && origin ? (
        <View>
          <Text className="px-4 pb-1 pt-3 text-xs uppercase tracking-[1px] text-muted-foreground">
            {t("hosts.hostActionSheet.connectFrom")}
          </Text>
          <Tabs<ConnectionOrigin>
            options={ORIGINS.map((id) => ({ id, label: ORIGIN_LABELS[id] }))}
            value={origin}
            onChange={changeOrigin}
          />
          {originNote ? (
            <Text className="border-b border-border px-4 py-2 text-meta text-muted-foreground">
              {originNote}
            </Text>
          ) : null}
        </View>
      ) : null}

      {blocked ? (
        <View className="gap-2 border-b border-border bg-card px-4 py-3">
          <Text className="text-xs leading-5 text-foreground">
            {blocked.reason}
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {blocked.fix && blocked.fix !== "auto" ? (
              <Button
                size="sm"
                onPress={async () => {
                  const retry = blocked.retry;
                  await changeOrigin(blocked.fix!);
                  retry();
                }}
              >
                {FIX_LABEL[blocked.fix]}
              </Button>
            ) : null}
            <Button size="sm" variant="muted" onPress={() => setBlocked(null)}>
              {t("hosts.hostActionSheet.dismiss")}
            </Button>
          </View>
        </View>
      ) : null}

      <ScrollView style={{ maxHeight: 440 }}>
        {/* Connection actions (SSH features + protocols) */}
        {[...connectActions, ...manageActions].map((action) => {
          const Icon = action.icon;
          return (
            <SheetRow
              key={action.id}
              icon={<Icon size={18} color={iconColor} />}
              label={action.label}
              onPress={() => void runAction(action)}
            />
          );
        })}
        {onTogglePin && !host.shared ? (
          <SheetRow
            icon={
              host.pin ? (
                <PinSlashIcon size={18} color={iconColor} />
              ) : (
                <PinIcon size={18} color={iconColor} />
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
            icon={<ChecklistIcon size={18} color={iconColor} />}
            label={t("hosts.hostActionSheet.select")}
            onPress={() => {
              onSelect(host);
              onClose();
            }}
          />
        ) : null}
        <SheetRow
          icon={<PencilIcon size={18} color={iconColor} />}
          label={t("hosts.hostActionSheet.editHost")}
          onPress={() => {
            onEdit(host);
            onClose();
          }}
        />
        <SheetRow
          icon={<CopyIcon size={18} color={iconColor} />}
          label={t("hosts.hostActionSheet.copyAddress")}
          onPress={copyAddress}
        />
        {onAddSubHost && !host.shared ? (
          <SheetRow
            icon={<ListUnorderedIcon size={18} color={iconColor} />}
            label={t("hosts.hostActionSheet.addSubHost")}
            onPress={() => {
              onAddSubHost(host);
              onClose();
            }}
          />
        ) : null}
        <SheetRow
          icon={<DuplicateIcon size={18} color={iconColor} />}
          label={t("hosts.hostActionSheet.cloneHost")}
          onPress={() => {
            onClone(host);
            onClose();
          }}
        />
        <SheetRow
          icon={<TrashIcon size={18} color={color("destructive")} />}
          label={t("hosts.hostActionSheet.deleteHost")}
          destructive
          onPress={() => {
            onDelete(host);
            onClose();
          }}
        />
      </ScrollView>
    </Sheet>
  );
}
