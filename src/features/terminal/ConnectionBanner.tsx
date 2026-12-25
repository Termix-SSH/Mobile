import { useEffect, useState } from "react";
import { View } from "react-native";
import { Button, Notice, Text } from "@/ui";
import type { ConnectionStatus } from "@/core/transport";
import { t } from "@/i18n";

/** The banner's text, so it can be tested without rendering. */
export function bannerText(
  state: ConnectionStatus,
  now: number,
): { title: string; detail?: string } | null {
  switch (state.status) {
    case "reconnecting": {
      if (state.nextAt === null) {
        return {
          title: t("terminal.connectionBanner.reconnectingTry", {
            attempt: state.attempt,
          }),
          detail: state.reason,
        };
      }
      const secs = Math.max(0, Math.ceil((state.nextAt - now) / 1000));
      return {
        title: t("terminal.connectionBanner.reconnectingInSTry", {
          secs,
          attempt: state.attempt,
        }),
        detail: state.reason,
      };
    }
    case "offline":
      return {
        title: t("terminal.connectionBanner.offlineWaitingForNetwork"),
        detail: state.reason,
      };
    default:
      return null;
  }
}

export function pendingText(count: number, held: boolean): string {
  const what = t("terminal.connectionBanner.typedChars", { count });
  return held
    ? t("terminal.connectionBanner.sendToTheNewShell", { what })
    : t("terminal.connectionBanner.waiting", { what });
}

/**
 * A line or two at the top of a terminal while it reconnects, plus the typed
 * input waiting to be sent. The terminal stays readable under it.
 */
export function ConnectionBanner({
  state,
  pending,
  pendingHeld,
  onReconnectNow,
  onSend,
  onDiscard,
}: {
  state: ConnectionStatus;
  pending: number;
  pendingHeld: boolean;
  onReconnectNow: () => void;
  onSend: () => void;
  onDiscard: () => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  const counting = state.status === "reconnecting" && state.nextAt !== null;
  useEffect(() => {
    if (!counting) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [counting, state]);

  const text = bannerText(state, now);
  if (!text && pending === 0) return null;

  return (
    <View
      className="absolute inset-x-0 top-0"
      style={{ zIndex: 125 }}
      accessibilityLiveRegion="polite"
    >
      {text ? (
        <Notice
          tone={state.status === "offline" ? "off" : "warn"}
          actions={
            <Button size="xs" variant="normal" onPress={onReconnectNow}>
              {t("terminal.connectionBanner.reconnectNow")}
            </Button>
          }
        >
          <Text className="text-small text-fg">{text.title}</Text>
          {text.detail ? (
            <Text className="text-small text-fg-dim" numberOfLines={1}>
              {text.detail}
            </Text>
          ) : null}
        </Notice>
      ) : null}
      {pending > 0 ? (
        <Notice
          actions={
            <>
              {pendingHeld ? (
                <Button size="xs" variant="normal" onPress={onSend}>
                  {t("terminal.connectionBanner.send")}
                </Button>
              ) : null}
              <Button size="xs" variant="ghost" onPress={onDiscard}>
                {t("terminal.connectionBanner.discard")}
              </Button>
            </>
          }
        >
          {pendingText(pending, pendingHeld)}
        </Notice>
      ) : null}
    </View>
  );
}
