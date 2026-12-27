import { useState } from "react";
import { Linking } from "react-native";
import { useRouter } from "expo-router";
import { DeviceMobileIcon, ServerIcon, TrashIcon } from "@/ui/icons";
import { useAppContext } from "@/contexts/AppContext";
import { useThemeColor } from "@/contexts/ThemeContext";
import {
  accountLabel,
  accounts,
  isServerAccount,
  useAccounts,
  useActiveClient,
  type Account,
} from "@/core/accounts";
import {
  changeServerPassword,
  deleteServerAccount,
  signOutClient,
} from "@/core/accounts/actions";
import { toUserMessage } from "@/core/errors";
import { useAccountSync, useSyncIssues } from "@/core/sync";
import {
  AddButton,
  Badge,
  Button,
  FormActions,
  FormRow,
  ListRow,
  PasswordInput,
  SectionCard,
  SettingBlock,
  SettingRow,
  SettingsLinkRow,
  Sheet,
  SheetBody,
  Text,
} from "@/ui";
import { toast } from "@/utils/toast";
import { useServerUser } from "../useServerUser";
import { deviceWord } from "@/utils/device-word";
import { t } from "@/i18n";

const STATE_TEXT = {
  idle: t("settings.controls.accountControls.synced"),
  syncing: t("settings.controls.accountControls.syncing"),
  offline: t("settings.controls.accountControls.offline"),
  error: t("settings.controls.accountControls.stopped"),
  signed_out: t("settings.controls.accountControls.signedOut"),
  off: t("settings.controls.accountControls.readsLive"),
} as const;

function AccountRow({
  account,
  active,
}: {
  account: Account;
  active: boolean;
}) {
  const router = useRouter();
  const color = useThemeColor();
  const status = useAccountSync(account.id);
  const { conflicts } = useSyncIssues(account.id);
  const server = isServerAccount(account) ? account : null;

  const meta = server
    ? [
        server.username,
        server.serverUrl.replace(/^https?:\/\//, ""),
        STATE_TEXT[status.state],
        conflicts.length
          ? t("settings.controls.accountControls.toReview", {
              count: conflicts.length,
            })
          : null,
      ]
        .filter(Boolean)
        .join(" | ")
    : t("settings.controls.accountControls.worksWithoutAServer");
  const Icon = server ? ServerIcon : DeviceMobileIcon;

  return (
    <ListRow
      tone={
        !server
          ? "off"
          : status.state === "error" || status.state === "signed_out"
            ? "error"
            : conflicts.length
              ? "warn"
              : "ok"
      }
      icon={<Icon color={color("fg-dim")} />}
      title={accountLabel(account)}
      badges={
        active ? (
          <Badge variant="accent">
            {t("settings.controls.accountControls.active")}
          </Badge>
        ) : null
      }
      meta={meta}
      onPress={() => {
        if (server) {
          router.push(`/tabs/settings/Sync?account=${account.id}` as never);
        } else if (!active) {
          accounts
            .setActive(account.id)
            .catch((e) =>
              toast.error(
                toUserMessage(
                  e,
                  t("accounts.accountSwitcher.couldNotSwitchAccount"),
                ),
              ),
            );
        }
      }}
    />
  );
}

/** Every account with its sync state. Tap a server for its sync settings. */
export function AccountsControl() {
  const { accounts: list, active } = useAccounts();
  const { openAuthFlow } = useAppContext();
  return (
    <SectionCard
      title={t("settings.schema.items.accounts")}
      hint={t("settings.controls.accountControls.eachServerKeepsItsOwn", {
        deviceWord,
      })}
      footer={
        <AddButton onPress={() => openAuthFlow("server")}>
          {t("settings.controls.accountControls.linkAServer")}
        </AddButton>
      }
    >
      {list.map((account) => (
        <AccountRow
          key={account.id}
          account={account}
          active={account.id === active.id}
        />
      ))}
    </SectionCard>
  );
}

function Value({ children }: { children: React.ReactNode }) {
  return <Text className="text-normal text-fg-dim">{children}</Text>;
}

/** Signed in user and sign in or out for the active server. */
export function ServerSessionControl() {
  const client = useActiveClient();
  const { isAuthenticated, setAuthenticated, openAuthFlow } = useAppContext();
  const user = useServerUser();
  const [busy, setBusy] = useState(false);
  if (!client) return null;

  const signOut = async () => {
    setBusy(true);
    try {
      await signOutClient(client);
      setAuthenticated(false);
    } catch (e) {
      toast.error(toUserMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (!isAuthenticated)
    return (
      <SettingBlock
        hint={t("settings.controls.accountControls.youAreSignedOutOf")}
      >
        <Button className="self-start" onPress={() => openAuthFlow("login")}>
          {t("settings.controls.accountControls.signIn")}
        </Button>
      </SettingBlock>
    );

  return (
    <>
      <SettingRow label={t("settings.controls.accountControls.signedInAs")}>
        <Value>{user.username || "-"}</Value>
      </SettingRow>
      <SettingRow label={t("settings.controls.accountControls.role")}>
        <Value>
          {user.isAdmin
            ? t("settings.controls.accountControls.administrator")
            : t("settings.controls.accountControls.user")}
        </Value>
      </SettingRow>
      {user.version ? (
        <SettingRow
          label={t("settings.controls.accountControls.serverVersion")}
        >
          <Value>v{user.version}</Value>
        </SettingRow>
      ) : null}
      <SettingBlock>
        <Button
          variant="normal"
          className="self-start"
          loading={busy}
          onPress={signOut}
        >
          {t("settings.controls.accountControls.signOut")}
        </Button>
      </SettingBlock>
    </>
  );
}

export function ChangePasswordControl() {
  const client = useActiveClient();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    try {
      await changeServerPassword(client, current, next);
      toast.success(t("settings.controls.accountControls.passwordChanged"));
      setCurrent("");
      setNext("");
    } catch (e) {
      toast.error(
        toUserMessage(
          e,
          t("settings.controls.accountControls.couldNotChangeThePassword"),
        ),
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <SectionCard
      title={t("settings.controls.accountControls.changePassword")}
      bodyClassName="gap-3 p-3"
    >
      <FormRow label={t("settings.controls.accountControls.currentPassword")}>
        <PasswordInput
          value={current}
          onChangeText={setCurrent}
          accessibilityLabel={t(
            "settings.controls.accountControls.currentPassword",
          )}
          autoCapitalize="none"
        />
      </FormRow>
      <FormRow label={t("settings.controls.accountControls.newPassword")}>
        <PasswordInput
          value={next}
          onChangeText={setNext}
          accessibilityLabel={t(
            "settings.controls.accountControls.newPassword",
          )}
          autoCapitalize="none"
        />
      </FormRow>
      <FormActions>
        <Button disabled={busy || !current || !next} onPress={submit}>
          {t("settings.controls.accountControls.changePassword")}
        </Button>
      </FormActions>
    </SectionCard>
  );
}

export function DeleteAccountControl() {
  const client = useActiveClient();
  const { setAuthenticated } = useAppContext();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const close = () => {
    setOpen(false);
    setPassword("");
  };
  const submit = async () => {
    setBusy(true);
    try {
      await deleteServerAccount(client, password);
      setAuthenticated(false);
      close();
      toast.success(t("settings.controls.accountControls.accountDeleted"));
    } catch (e) {
      toast.error(
        toUserMessage(
          e,
          t("settings.controls.accountControls.couldNotDeleteTheAccount"),
        ),
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <SettingsLinkRow
        label={t("settings.controls.accountControls.deleteServerAccount")}
        icon={TrashIcon}
        destructive
        onPress={() => setOpen(true)}
      />
      <Sheet
        scroll
        visible={open}
        onClose={close}
        title={t("settings.controls.accountControls.deleteServerAccount")}
        description={t(
          "settings.controls.accountControls.thisPermanentlyDeletesYourAccount",
        )}
        footer={
          <Button
            variant="danger"
            disabled={busy || !password}
            onPress={submit}
          >
            {t("settings.controls.accountControls.delete")}
          </Button>
        }
      >
        <SheetBody>
          <PasswordInput
            value={password}
            onChangeText={setPassword}
            placeholder={t(
              "settings.controls.accountControls.confirmYourPassword",
            )}
            autoCapitalize="none"
          />
        </SheetBody>
      </Sheet>
    </>
  );
}

/** The linked server in the phone's browser, for what is only set there. */
export function WebAppControl() {
  const client = useActiveClient();
  if (!client) return null;
  return (
    <SettingRow
      label={t("settings.schema.items.webApp")}
      description={t("settings.schema.items.webAppHint")}
    >
      <Button
        variant="normal"
        onPress={() => void Linking.openURL(client.serverUrl).catch(() => {})}
      >
        {t("settings.controls.accountControls.openWebApp")}
      </Button>
    </SettingRow>
  );
}
