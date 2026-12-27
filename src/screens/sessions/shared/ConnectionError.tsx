import { View } from "react-native";
import { AlertIcon, SyncIcon } from "@/ui/icons";
import { Button, Surface, Text } from "@/ui";
import { useThemeColor } from "@/contexts/ThemeContext";
import {
  failureTitle,
  hintFor,
  type ConnectFailure,
  type ConnectionOrigin,
} from "@/core/transport";
import { deviceWord } from "@/utils/device-word";
import { t } from "@/i18n";

const SWITCH_LABEL: Record<Exclude<ConnectionOrigin, "auto">, string> = {
  server: t("sessions.shared.connectionError.connectThroughTheServer"),
  device: t("sessions.shared.connectionError.connectFromThis", { deviceWord }),
};

const VIA: Record<string, string> = {
  local: t("sessions.shared.connectionError.triedFromThis", { deviceWord }),
  relay: t("sessions.shared.connectionError.triedThroughTheServer"),
};

/**
 * What failed and what to try, with buttons for it. Shown in place of a tab
 * that could not connect, never a spinner.
 */
export function ConnectionError({
  failure,
  switchTo,
  onRetry,
  onSwitch,
  onClose,
}: {
  failure: ConnectFailure;
  switchTo?: ConnectionOrigin;
  onRetry?: () => void;
  onSwitch?: (origin: ConnectionOrigin) => void;
  onClose?: () => void;
}) {
  const color = useThemeColor();
  const hint = failure.hint || hintFor(failure.stage, failure.origin);
  const canSwitch = switchTo && switchTo !== "auto" && onSwitch;

  return (
    <Surface className="flex-1 items-center justify-center p-6">
      <View className="w-full max-w-form-width gap-3">
        <View className="flex-row items-center gap-2">
          <AlertIcon color={color("error")} />
          <Text
            weight="strong"
            accessibilityRole="header"
            className="flex-1 text-medium"
          >
            {failureTitle(failure.stage)}
          </Text>
        </View>
        <Text selectable className="text-normal text-fg-dim">
          {failure.message}
        </Text>
        <Text className="text-normal">{hint}</Text>
        {failure.origin ? (
          <Text className="text-small text-fg-dim">{VIA[failure.origin]}</Text>
        ) : null}
        <View className="mt-1 flex-row flex-wrap gap-2">
          {onRetry ? (
            <Button icon={<SyncIcon />} onPress={onRetry}>
              {t("sessions.shared.connectionError.tryAgain")}
            </Button>
          ) : null}
          {canSwitch ? (
            <Button variant="normal" onPress={() => onSwitch(switchTo)}>
              {SWITCH_LABEL[switchTo]}
            </Button>
          ) : null}
          {onClose ? (
            <Button variant="normal" onPress={onClose}>
              {t("sessions.shared.connectionError.close")}
            </Button>
          ) : null}
        </View>
      </View>
    </Surface>
  );
}
