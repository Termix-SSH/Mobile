import { ScrollView, Share } from "react-native";
import { useRouter } from "expo-router";
import * as Clipboard from "expo-clipboard";
import { SettingsScreen } from "./SettingsScreen";
import { clearLogs, formatLogs, useLogs } from "@/core/log/buffer";
import { ActionRow, Button, EmptyState, Notice, Text } from "@/ui";
import { useBottomInset } from "@/ui/bottom-inset";
import { toast } from "@/utils/toast";
import { t } from "@/i18n";

const LEVEL_COLOR: Record<string, string> = {
  error: "text-error",
  warn: "text-warn",
  success: "text-ok",
};

/** The latest log lines from this run of the app, for bug reports. */
export default function Logs() {
  const router = useRouter();
  const bottom = useBottomInset();
  const lines = useLogs();

  return (
    <SettingsScreen
      title={t("settings.logs.logs")}
      onBack={() => router.back()}
    >
      <ActionRow
        end={
          <Button variant="ghost" disabled={!lines.length} onPress={clearLogs}>
            {t("settings.logs.clear")}
          </Button>
        }
      >
        <Button
          variant="normal"
          disabled={!lines.length}
          onPress={async () => {
            await Clipboard.setStringAsync(formatLogs(lines));
            toast.success(t("settings.logs.logsCopied"));
          }}
        >
          {t("settings.logs.copy")}
        </Button>
        <Button
          variant="normal"
          disabled={!lines.length}
          onPress={() => void Share.share({ message: formatLogs(lines) })}
        >
          {t("settings.logs.share")}
        </Button>
      </ActionRow>
      <Notice lines={3}>{t("settings.logs.latestLinesFromThisRun")}</Notice>
      {lines.length ? (
        <ScrollView
          contentContainerStyle={{ paddingBottom: bottom }}
          contentContainerClassName="p-3"
        >
          {[...lines].reverse().map((l, i) => (
            <Text
              key={`${l.at}-${i}`}
              selectable
              className={`mb-1 text-small ${LEVEL_COLOR[l.level] ?? "text-fg-dim"}`}
            >
              {l.text}
            </Text>
          ))}
        </ScrollView>
      ) : (
        <EmptyState
          title={t("settings.logs.noLogsYet")}
          hint={t("settings.logs.nothingHasBeenLogged")}
        />
      )}
    </SettingsScreen>
  );
}
