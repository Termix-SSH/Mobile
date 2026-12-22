import * as Clipboard from "expo-clipboard";
import { CopyIcon, PlayIcon, SquareIcon, XIcon } from "@/ui/icons";
import type { TunnelCardProps } from "@/types";
import { Badge, Button, ListRow, Text, type StatusTone } from "@/ui";
import { toast } from "@/utils/toast";
import { t } from "@/i18n";

const STATUS_TEXT: Record<StatusTone, string> = {
  ok: "text-ok",
  warn: "text-warn",
  error: "text-error",
  accent: "text-link",
  off: "text-fg-dim",
};

/**
 * One configured tunnel as a row: source:port to endpoint:port, its live state,
 * and the one thing the state allows at the right.
 */
export default function TunnelCard({
  tunnel,
  status,
  isLoading,
  onAction,
}: TunnelCardProps) {
  const statusValue = status?.status?.toUpperCase() || "DISCONNECTED";
  const info = statusInfo(statusValue, status);

  const canConnect =
    !status ||
    statusValue === "DISCONNECTED" ||
    statusValue === "ERROR" ||
    statusValue === "FAILED";
  const canDisconnect = statusValue === "CONNECTED";
  const canCancel =
    statusValue === "CONNECTING" ||
    statusValue === "RETRYING" ||
    statusValue === "WAITING";

  const action = canConnect
    ? {
        id: "connect" as const,
        icon: PlayIcon,
        label: t("tunnels.tunnelCard.connect"),
      }
    : canDisconnect
      ? {
          id: "disconnect" as const,
          icon: SquareIcon,
          label: t("tunnels.tunnelCard.disconnect"),
        }
      : canCancel
        ? {
            id: "cancel" as const,
            icon: XIcon,
            label: t("tunnels.tunnelCard.cancel"),
          }
        : null;

  const copyLocal = async () => {
    await Clipboard.setStringAsync(`localhost:${tunnel.sourcePort}`);
    toast.success(t("tunnels.tunnelCard.localEndpointCopied"));
  };

  const mode = tunnel.mode || tunnel.tunnelType;

  return (
    <ListRow
      title={t("tunnels.tunnelCard.tunnel", { sourcePort: tunnel.sourcePort })}
      badges={mode ? <Badge variant="neutral">{mode}</Badge> : null}
      meta={
        tunnel.mode === "dynamic"
          ? `localhost:${tunnel.sourcePort} (SOCKS5 Proxy)`
          : `localhost:${tunnel.sourcePort} → ${tunnel.endpointHost || tunnel.targetHost || "127.0.0.1"}:${tunnel.endpointPort}`
      }
      tone={info.tone}
      end={
        action ? (
          <Button
            size="icon"
            variant={action.id === "connect" ? "primary" : "normal"}
            accessibilityLabel={action.label}
            loading={isLoading}
            icon={<action.icon />}
            onPress={() => void onAction(action.id)}
          />
        ) : null
      }
      menu={[
        ...(action
          ? [
              {
                id: action.id,
                icon: action.icon,
                label: action.label,
                disabled: isLoading,
                onPress: () => void onAction(action.id),
              },
            ]
          : []),
        {
          id: "copy",
          icon: CopyIcon,
          label: t("tunnels.tunnelCard.copyLocalEndpoint"),
          onPress: () => void copyLocal(),
        },
      ]}
    >
      <Text
        className={`text-small ${STATUS_TEXT[info.tone]}`}
        numberOfLines={3}
      >
        {(statusValue === "ERROR" || statusValue === "FAILED") && status?.reason
          ? `${info.label} | ${status.reason}`
          : info.label}
      </Text>
    </ListRow>
  );
}

function statusInfo(
  statusValue: string,
  status: TunnelCardProps["status"],
): { label: string; tone: StatusTone } {
  switch (statusValue) {
    case "CONNECTED":
      return { label: t("tunnels.tunnelCard.connected"), tone: "ok" };
    case "CONNECTING":
      return { label: t("tunnels.tunnelCard.connecting"), tone: "accent" };
    case "DISCONNECTING":
      return { label: t("tunnels.tunnelCard.disconnecting"), tone: "warn" };
    case "ERROR":
    case "FAILED":
      return { label: t("tunnels.tunnelCard.error"), tone: "error" };
    case "RETRYING":
      return {
        label: t("tunnels.tunnelCard.retrying", {
          value: status?.retryCount || 0,
          value2: status?.maxRetries || 0,
        }),
        tone: "warn",
      };
    case "WAITING":
      return {
        label: status?.nextRetryIn
          ? t("tunnels.tunnelCard.waitingS", {
              value: Math.ceil(status.nextRetryIn / 1000),
            })
          : t("tunnels.tunnelCard.waiting"),
        tone: "off",
      };
    default:
      return { label: t("tunnels.tunnelCard.disconnected"), tone: "off" };
  }
}
