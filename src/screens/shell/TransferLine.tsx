import { View } from "react-native";
import { SIZES } from "@/constants/tokens";
import {
  sumTransfers,
  transferPercent,
  useTransferActivity,
} from "@/core/transfers";
import { IconButton, NavRow, Pane, ProgressBar } from "@/ui";
import { AlertIcon, ArrowSwitchIcon, XIcon } from "@/ui/icons";
import { useThemeColor } from "@/contexts/ThemeContext";
import { t } from "@/i18n";
import { transferNote, useShowSession } from "./running";

/** File transfers in one line over the tabs, only while some run or failed. */
export function TransferLine() {
  const entries = useTransferActivity();
  const show = useShowSession();
  const color = useThemeColor();
  const sum = sumTransfers(entries);
  if (!sum) return null;
  const percent = transferPercent(sum);
  const running = sum.active > 0;
  const target =
    entries.find((e) => (running ? e.active > 0 : e.failed > 0)) ?? entries[0];
  const label = transferNote(sum, percent);
  return (
    <Pane testID="transfer-line" tone="frame" edge="top">
      <NavRow
        label={label}
        icon={
          running ? (
            <ArrowSwitchIcon size={SIZES.icon} color={color("fg-dim")} />
          ) : (
            <AlertIcon size={SIZES.icon} color={color("error")} />
          )
        }
        note={entries.length === 1 ? target.hostName : undefined}
        onPress={() => show(target.sessionId)}
        trailing={
          running ? null : (
            <IconButton
              icon={XIcon}
              label={t("shell.status.clearFailed")}
              onPress={() => entries.forEach((e) => e.clear())}
            />
          )
        }
      />
      {running ? (
        <View className="px-3 pb-2">
          <ProgressBar percent={percent} label={label} />
        </View>
      ) : null}
    </Pane>
  );
}
