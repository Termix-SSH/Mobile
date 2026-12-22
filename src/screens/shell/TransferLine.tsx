import { useContext } from "react";
import { View } from "react-native";
import { SIZES } from "@/constants/tokens";
import {
  sumTransfers,
  transferPercent,
  useTransferActivity,
  type TransferEntry,
} from "@/core/transfers";
import {
  BottomBarShown,
  IconButton,
  NavRow,
  Pane,
  ProgressBar,
  SideBarShown,
} from "@/ui";
import { AlertIcon, ArrowSwitchIcon, XIcon } from "@/ui/icons";
import { useThemeColor } from "@/contexts/ThemeContext";
import { t } from "@/i18n";
import { transferNote, useShowSession } from "./running";

/**
 * File transfers in one line over the tabs, only while some run or failed. A
 * files tab that covers the shell passes its own `sessionId` and shows its
 * line itself; beside a shell that shows one it stays away.
 */
export function TransferLine({
  sessionId,
  onPress,
}: {
  sessionId?: string;
  onPress?: () => void;
} = {}) {
  const all = useTransferActivity();
  const bottomBar = useContext(BottomBarShown);
  const sideBar = useContext(SideBarShown);
  if (sessionId && (bottomBar || sideBar)) return null;
  const entries = sessionId
    ? all.filter((e) => e.sessionId === sessionId)
    : all;
  return <Line entries={entries} onPress={onPress} />;
}

function Line({
  entries,
  onPress,
}: {
  entries: TransferEntry[];
  onPress?: () => void;
}) {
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
        onPress={onPress ?? (() => show(target.sessionId))}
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
