import type { SessionState } from "@/core/sessions/status";
import { StatusDot, type StatusTone } from "@/ui";
import { t } from "@/i18n";

const LABELS: Partial<Record<SessionState, string>> = {
  reconnecting: t("sessions.navigation.tabStatusMark.reconnecting"),
  offline: t("sessions.navigation.tabStatusMark.waitingForNetwork"),
  failed: t("sessions.navigation.tabStatusMark.connectionFailed"),
};

/** What a tab's status adds to its accessibility label. */
export function statusLabel(state: SessionState | undefined): string | null {
  return (state && LABELS[state]) ?? null;
}

const TONES: Partial<Record<SessionState, StatusTone>> = {
  reconnecting: "warn",
  offline: "off",
  failed: "error",
};

/** A dot on a tab when its connection needs attention. A healthy tab shows nothing. */
export function TabStatusMark({ state }: { state: SessionState | undefined }) {
  const tone = state && TONES[state];
  return tone ? <StatusDot testID="tab-status-mark" tone={tone} /> : null;
}
