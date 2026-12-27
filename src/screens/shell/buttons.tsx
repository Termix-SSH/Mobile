import { View } from "react-native";
import { router } from "expo-router";
import {
  accountLabel,
  useActiveAccount,
  useActiveClient,
} from "@/core/accounts";
import { useAppContext } from "@/contexts/AppContext";
import { useUnreadAlerts } from "@/screens/notifications/unread";
import { t } from "@/i18n";
import { Button, CountBadge, IconButton } from "@/ui";
import { BellIcon, DeviceMobileIcon, ServerIcon } from "@/ui/icons";

export const NOTIFICATIONS = "/tabs/settings/Notifications";

/** Which account is on. Opens the switcher. */
export function AccountButton({ className }: { className?: string }) {
  const account = useActiveAccount();
  const { openAccountSwitcher } = useAppContext();
  const Icon = account.kind === "local" ? DeviceMobileIcon : ServerIcon;
  const name = accountLabel(account);
  return (
    <Button
      variant="ghost"
      onPress={openAccountSwitcher}
      accessibilityLabel={t("shell.appHeader.accountSwitch", { account: name })}
      className={className}
      icon={<Icon />}
    >
      {name}
    </Button>
  );
}

/** Opens the notifications, with how many are new. Nothing without a server. */
export function Bell() {
  const client = useActiveClient();
  const unread = useUnreadAlerts();
  if (!client || !client.api.alerts.available()) return null;
  return (
    <View>
      <IconButton
        icon={BellIcon}
        label={
          unread > 0
            ? t("shell.appHeader.notificationsUnread", { unread })
            : t("shell.appHeader.notifications")
        }
        onPress={() => router.navigate(NOTIFICATIONS as never)}
      />
      <View pointerEvents="none" className="absolute left-3 top-3">
        <CountBadge count={unread} />
      </View>
    </View>
  );
}
