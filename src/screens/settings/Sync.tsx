import { useState } from "react";
import { ScrollView, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SyncIcon } from "@/ui/icons";
import {
  accountLabel,
  accounts,
  isServerAccount,
  useAccounts,
  useClient,
} from "@/core/accounts";
import { toUserMessage } from "@/core/errors";
import {
  describeReason,
  kindsOf,
  resolveConflict,
  retryRejected,
  rowLabel,
  setKindEnabled,
  sync,
  SYNC_KINDS,
  typeLabel,
  useAccountSync,
  useSyncIssues,
} from "@/core/sync";
import { useAppContext } from "@/contexts/AppContext";
import {
  Badge,
  Button,
  EmptyState,
  SectionCard,
  SettingBlock,
  SettingRow,
  Switch,
  Text,
} from "@/ui";
import { useBottomInset } from "@/ui/bottom-inset";
import { toast } from "@/utils/toast";
import { ProxySettings } from "@/screens/accounts/ProxySettings";
import { SavedLoginRow } from "@/screens/accounts/SavedLoginRow";
import { UnlinkSheet } from "@/screens/accounts/UnlinkSheet";
import { useSyncFix } from "@/screens/accounts/useSyncFix";
import { SettingsScreen } from "./SettingsScreen";
import { deviceWord } from "@/utils/device-word";
import { t } from "@/i18n";

function since(iso: string | null): string {
  if (!iso) return t("settings.sync.notYet");
  const seconds = Math.max(0, (Date.now() - Date.parse(iso)) / 1000);
  if (seconds < 60) return t("settings.sync.justNow");
  if (seconds < 3600)
    return t("settings.sync.minAgo", { value: Math.floor(seconds / 60) });
  if (seconds < 86400)
    return t("settings.sync.hoursAgo", { value: Math.floor(seconds / 3600) });
  return new Date(iso).toLocaleDateString();
}

const STATE_TEXT = {
  idle: t("settings.sync.synced"),
  syncing: t("settings.sync.syncing"),
  offline: t("settings.sync.offline"),
  error: t("settings.sync.stopped"),
  signed_out: t("settings.sync.signedOut"),
  off: t("settings.sync.waitingToSync"),
} as const;

/** Sync status and settings of a linked server: the one in the link, else the active one. */
export default function SyncSettings() {
  const router = useRouter();
  const params = useLocalSearchParams<{ account?: string }>();
  const { accounts: list, active } = useAccounts();
  const account = list.find((a) => a.id === params.account) ?? active;
  const client = useClient(account.id);
  const status = useAccountSync(account.id);
  const { conflicts, rejected } = useSyncIssues(account.id);
  const { openAuthFlow } = useAppContext();
  const { fix, overlay } = useSyncFix(account.id, async () => {
    // Signing in works on the active account.
    if (account.id !== active.id) await accounts.setActive(account.id);
    openAuthFlow("login");
  });
  const [unlinkOpen, setUnlinkOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const bottom = useBottomInset();

  const server = isServerAccount(account) ? account : null;
  const synced = server?.options.sync === true;
  const offKinds = new Set(server ? kindsOf(server.disabledTypes) : []);
  const reason = describeReason(status.reason ?? server?.lastError);

  const syncNow = async () => {
    setBusy(true);
    try {
      await sync.syncNow(account.id, { full: true });
      if (sync.get(account.id).state === "off") {
        toast.error(t("settings.sync.signInToThisServer"));
      }
    } finally {
      setBusy(false);
    }
  };

  const toggleKind = async (kindId: string, on: boolean) => {
    try {
      await setKindEnabled(account.id, kindId, on);
    } catch (error) {
      toast.error(toUserMessage(error, t("settings.sync.couldNotChangeThat")));
    }
  };

  return (
    <SettingsScreen
      title={t("settings.sync.sync")}
      onBack={() => router.back()}
    >
      {!server ? (
        <EmptyState title={t("settings.sync.thisDeviceDoesNotSync")} />
      ) : (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: bottom }}
          contentContainerClassName="gap-3 p-3"
        >
          <SectionCard
            title={accountLabel(server)}
            hint={t("settings.sync.keepsHostsCredentialsSnippetsAnd", {
              server: accountLabel(server),
              deviceWord,
            })}
            docs="mobile/linking"
          >
            {synced ? (
              <>
                <SettingRow
                  label={STATE_TEXT[status.state]}
                  description={
                    (status.reason ?? server.lastError)
                      ? reason.message
                      : t("settings.sync.lastSynced", {
                          value: since(
                            status.lastSyncAt ?? server.lastSyncAt,
                          ).toLowerCase(),
                        })
                  }
                >
                  {status.live ? (
                    <Badge variant="ok">{t("settings.sync.live")}</Badge>
                  ) : null}
                </SettingRow>
                <SettingBlock>
                  <View className="flex-row flex-wrap gap-2">
                    <Button
                      variant="normal"
                      icon={<SyncIcon />}
                      loading={busy || status.state === "syncing"}
                      onPress={() => void syncNow()}
                      disabled={status.state === "signed_out"}
                    >
                      {t("settings.sync.syncNow")}
                    </Button>
                    {status.reason && reason.fix && reason.fix !== "retry" ? (
                      <Button onPress={() => fix(reason.fix!)}>
                        {reason.fixLabel ?? t("settings.sync.fix")}
                      </Button>
                    ) : null}
                  </View>
                </SettingBlock>
              </>
            ) : (
              <SettingBlock
                label={t("settings.sync.thisServerReadsLiveAnd", {
                  deviceWord,
                })}
                hint={t("settings.sync.turnOnTheSyncPlugin", { deviceWord })}
              />
            )}
          </SectionCard>

          {synced ? (
            <>
              <SectionCard
                title={t("settings.sync.whatSyncs")}
                hint={t("settings.sync.turnedOffThatDataStays", { deviceWord })}
              >
                {SYNC_KINDS.map((kind) => (
                  <SettingRow
                    key={kind.id}
                    label={kind.label}
                    description={kind.description}
                  >
                    <Switch
                      checked={!offKinds.has(kind.id)}
                      onChange={(on) => void toggleKind(kind.id, on)}
                      accessibilityLabel={kind.label}
                    />
                  </SettingRow>
                ))}
              </SectionCard>

              {conflicts.length ? (
                <SectionCard
                  title={t("settings.sync.conflicts")}
                  hint={t("settings.sync.changedHereAndOnThe")}
                >
                  {conflicts.map((conflict) => (
                    <SettingBlock
                      key={conflict.id}
                      label={rowLabel(conflict.localRow)}
                      hint={typeLabel(conflict.entityType)}
                    >
                      <View className="flex-row gap-2">
                        <Button
                          variant="normal"
                          size="sm"
                          onPress={() =>
                            void resolveConflict(
                              account.id,
                              conflict.id,
                              "server",
                            )
                          }
                        >
                          {t("settings.sync.useServer")}
                        </Button>
                        <Button
                          variant="normal"
                          size="sm"
                          onPress={() =>
                            void resolveConflict(
                              account.id,
                              conflict.id,
                              "mine",
                            )
                          }
                        >
                          {t("settings.sync.keepMine")}
                        </Button>
                      </View>
                    </SettingBlock>
                  ))}
                </SectionCard>
              ) : null}

              {rejected.length ? (
                <SectionCard
                  title={t("settings.sync.notSavedOnTheServer")}
                  hint={t("settings.sync.theServerRefusedTheseChanges", {
                    deviceWord,
                  })}
                  footer={
                    <Button
                      variant="normal"
                      onPress={() => void retryRejected(account.id)}
                    >
                      {t("settings.sync.tryAgain")}
                    </Button>
                  }
                >
                  {rejected.map((record) => (
                    <SettingRow
                      key={`${record.entityType}:${record.syncId}`}
                      label={typeLabel(record.entityType)}
                      description={record.error ?? undefined}
                    >
                      <Text className="text-small text-fg-dim">
                        {record.syncId.slice(0, 8)}
                      </Text>
                    </SettingRow>
                  ))}
                </SectionCard>
              ) : null}
            </>
          ) : null}

          {client ? (
            <SavedLoginRow key={`login-${client.accountId}`} client={client} />
          ) : null}

          {client?.isLoaded() ? (
            <ProxySettings
              key={`proxy-${client.accountId}`}
              client={client}
              onSaved={() => void sync.syncNow(account.id)}
            />
          ) : null}

          <Button variant="danger" onPress={() => setUnlinkOpen(true)}>
            {t("settings.sync.unlinkThisServer")}
          </Button>
        </ScrollView>
      )}

      {overlay}
      <UnlinkSheet
        account={server}
        visible={unlinkOpen}
        onClose={() => setUnlinkOpen(false)}
        onDone={() => router.back()}
      />
    </SettingsScreen>
  );
}
