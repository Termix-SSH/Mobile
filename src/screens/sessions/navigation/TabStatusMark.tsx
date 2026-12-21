import { View } from "react-native";
import { useThemeColor } from "@/contexts/ThemeContext";
import type { SessionState } from "@/core/sessions/status";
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

/**
 * Small square on a tab when its connection needs attention. A healthy tab
 * shows nothing.
 */
export function TabStatusMark({ state }: { state: SessionState | undefined }) {
  const color = useThemeColor();
  if (!statusLabel(state)) return null;
  const fill =
    state === "failed"
      ? color("destructive")
      : state === "offline"
        ? color("muted-foreground")
        : color("warning");
  return (
    <View
      testID="tab-status-mark"
      style={{ width: 6, height: 6, backgroundColor: fill }}
    />
  );
}
