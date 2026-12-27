import { View } from "react-native";
import { Spinner } from "@/ui/Spinner";
import { AlertIcon } from "@/ui/icons";
import { isServerAccount, useActiveAccount } from "@/core/accounts";
import { describeReason, useAccountSync } from "@/core/sync";
import { useAppContext } from "@/contexts/AppContext";
import { useThemeColor } from "@/contexts/ThemeContext";
import { useSyncFix } from "@/screens/accounts/useSyncFix";
import { Button, Pane, Text } from "@/ui";
import { deviceWord } from "@/utils/device-word";
import { t } from "@/i18n";

/** Reasons that need the user; offline and server hiccups retry on their own. */
const SHOWN = new Set([
  "expired",
  "revoked",
  "proxy_login",
  "basic_auth",
  "client_cert",
  "tls",
  "version_mismatch",
  "different_account",
]);

/**
 * Says why the active server stopped syncing and offers the quickest fix,
 * or that its hosts are on their way the first time.
 */
export function SyncBanner() {
  const color = useThemeColor();
  const account = useActiveAccount();
  const status = useAccountSync(account.id);
  const { openAuthFlow } = useAppContext();
  const { fix, overlay } = useSyncFix(account.id, () => openAuthFlow("login"));

  if (!isServerAccount(account) || account.options.sync !== true) return null;

  const reason = status.reason ?? account.lastError;
  if (status.state === "syncing" && !status.lastSyncAt && !account.lastSyncAt) {
    return (
      <Pane
        tone="frame"
        edge="bottom"
        className="flex-row items-center gap-2 px-3 py-3"
      >
        <Spinner />
        <Text className="flex-1 text-small text-fg-dim">
          {t("hosts.syncBanner.gettingYourHostsFromThe")}
        </Text>
      </Pane>
    );
  }
  if (!reason || !SHOWN.has(reason)) return null;

  const text = describeReason(reason);
  return (
    <Pane tone="frame" edge="bottom" className="gap-2 px-3 py-3">
      <View className="flex-row items-start gap-2">
        <AlertIcon color={color("error")} />
        <View className="flex-1">
          <Text weight="strong" className="text-normal">
            {text.title}
          </Text>
          <Text className="text-small text-fg-dim">
            {t("hosts.syncBanner.yourHostsStayOnThis", {
              message: text.message,
              deviceWord,
            })}
          </Text>
        </View>
      </View>
      {text.fix && text.fixLabel ? (
        <Button
          variant="normal"
          className="self-start"
          onPress={() => fix(text.fix!)}
        >
          {text.fixLabel}
        </Button>
      ) : null}
      {overlay}
    </Pane>
  );
}
