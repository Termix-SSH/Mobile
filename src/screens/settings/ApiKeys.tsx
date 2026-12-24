import { useState, useEffect, useCallback } from "react";
import { View, ScrollView, RefreshControl } from "react-native";
import { useRouter } from "expo-router";
import { CopyIcon, TrashIcon, KeyIcon } from "@/ui/icons";
import * as Clipboard from "expo-clipboard";
import { UserInfo } from "@/types";
import {
  AddButton,
  Button,
  EmptyState,
  Field,
  IconButton,
  Input,
  List,
  ListRow,
  LoadingState,
  Select,
  Sheet,
  SheetBody,
  Text,
  useConfirm,
} from "@/ui";
import { useBottomInset } from "@/ui/bottom-inset";
import { useThemeColor } from "@/contexts/ThemeContext";
import { toast } from "@/utils/toast";
import { apiOf, useActiveClient } from "@/core/accounts";
import type { ApiKey } from "@/core/api/types";
import { SettingsScreen } from "./SettingsScreen";
import { t } from "@/i18n";

function formatDate(iso: string | null): string {
  if (!iso) return t("settings.apiKeys.never");
  return new Date(iso).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

/** The end date as typed, YYYY/MM/DD. Null when it is no real date. */
function parseExpiry(text: string): Date | null {
  const date = new Date(text.trim().replace(/\//g, "-"));
  return Number.isNaN(date.getTime()) ? null : date;
}

// Older servers send `id` in place of `userId`.
function getUserId(u: UserInfo): string {
  return u.userId || (u as { id?: string }).id || "";
}

export default function ApiKeys() {
  const client = useActiveClient();
  const router = useRouter();
  const bottom = useBottomInset();
  const confirm = useConfirm();
  const color = useThemeColor();

  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [users, setUsers] = useState<UserInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Create form state
  const [createDialog, setCreateDialog] = useState(false);
  const [keyName, setKeyName] = useState("");
  const [keyUserId, setKeyUserId] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [dateError, setDateError] = useState<string>();
  const [createBusy, setCreateBusy] = useState(false);

  // Shown once in the same sheet, since swapping sheets can drop the second.
  const [newKeySecret, setNewKeySecret] = useState("");

  const load = useCallback(async () => {
    try {
      const [keysRes, usersRes] = await Promise.all([
        apiOf(client).apiKeys.getApiKeys(),
        apiOf(client).users.getUserList(),
      ]);
      setKeys(keysRes?.apiKeys ?? []);
      setUsers(usersRes?.users ?? []);
    } catch {
      toast.error(t("settings.apiKeys.failedToLoadApiKeys"));
    }
  }, [client]);

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, [load]);

  const openCreate = () => {
    setKeyName("");
    setExpiresAt("");
    setDateError(undefined);
    setCreateBusy(false);
    setKeyUserId(users.length > 0 ? getUserId(users[0]) : "");
    setCreateDialog(true);
  };

  const closeCreate = () => {
    setCreateDialog(false);
    setCreateBusy(false);
    setNewKeySecret("");
  };

  // Puts the slashes into YYYY/MM/DD while typing.
  const handleExpiresChange = (text: string) => {
    const digits = text.replace(/[^\d]/g, "");
    let formatted = digits;
    if (digits.length > 4)
      formatted = digits.slice(0, 4) + "/" + digits.slice(4);
    if (digits.length > 6)
      formatted =
        digits.slice(0, 4) +
        "/" +
        digits.slice(4, 6) +
        "/" +
        digits.slice(6, 8);
    setExpiresAt(formatted);
    setDateError(undefined);
  };

  const handleCreate = async () => {
    if (!keyName.trim() || !keyUserId) return;
    const expiry = expiresAt ? parseExpiry(expiresAt) : undefined;
    if (expiry === null) {
      setDateError(t("settings.apiKeys.notADate"));
      return;
    }
    setCreateBusy(true);
    try {
      const res = await apiOf(client).apiKeys.createApiKey(
        keyName.trim(),
        keyUserId,
        expiry?.toISOString(),
      );
      load();
      const secret = res?.token ?? res?.key ?? "";
      if (secret) setNewKeySecret(secret);
      else closeCreate();
    } catch (e: any) {
      toast.error(
        e?.response?.data?.error ??
          e?.message ??
          t("settings.apiKeys.failedToCreateApiKey"),
      );
    } finally {
      setCreateBusy(false);
    }
  };

  const handleDelete = async (keyId: string, name: string) => {
    const ok = await confirm({
      title: t("settings.apiKeys.deleteApiKey"),
      description: t("settings.apiKeys.willStopWorkingRightAway", { name }),
    });
    if (!ok) return;
    try {
      await apiOf(client).apiKeys.deleteApiKey(keyId);
      setKeys((prev) => prev.filter((k) => k.id !== keyId));
      toast.success(t("settings.apiKeys.apiKeyDeleted"));
    } catch {
      toast.error(t("settings.apiKeys.failedToDeleteApiKey"));
    }
  };

  return (
    <SettingsScreen
      title={t("settings.apiKeys.apiKeys")}
      onBack={() => router.back()}
      headerRight={
        <AddButton iconOnly onPress={openCreate}>
          {t("settings.apiKeys.newApiKey")}
        </AddButton>
      }
    >
      {loading ? (
        <LoadingState />
      ) : (
        <ScrollView
          contentContainerStyle={{ paddingBottom: bottom }}
          contentContainerClassName="gap-3 p-3"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={async () => {
                setRefreshing(true);
                await load();
                setRefreshing(false);
              }}
              tintColor={color("fg-dim")}
              colors={[color("fg-dim")]}
            />
          }
        >
          <Text className="text-small text-fg-dim">
            {t("settings.apiKeys.apiKeysAllowProgrammaticAccess")}
          </Text>

          {keys.length === 0 ? (
            <EmptyState
              icon={KeyIcon}
              title={t("settings.apiKeys.noApiKeysYet")}
            />
          ) : (
            <List>
              {keys.map((k) => (
                <ListRow
                  key={k.id}
                  icon={<KeyIcon color={color("fg-dim")} />}
                  title={k.name}
                  meta={
                    <Text className="text-small text-fg-dim">
                      {[
                        (k as { username?: string }).username,
                        t("settings.apiKeys.created", {
                          createdAt: formatDate(k.createdAt),
                        }),
                        t("settings.apiKeys.lastUsed", {
                          lastUsedAt: formatDate(k.lastUsedAt),
                        }),
                        k.expiresAt
                          ? t("settings.apiKeys.expires", {
                              expiresAt: formatDate(k.expiresAt),
                            })
                          : null,
                      ]
                        .filter(Boolean)
                        .join(" | ")}
                    </Text>
                  }
                  end={
                    <IconButton
                      icon={TrashIcon}
                      label={t("settings.apiKeys.delete", { name: k.name })}
                      onPress={() => void handleDelete(k.id, k.name)}
                    />
                  }
                />
              ))}
            </List>
          )}
        </ScrollView>
      )}

      {/* Create dialog */}
      <Sheet
        scroll
        visible={createDialog || !!newKeySecret}
        onClose={closeCreate}
        icon={<KeyIcon color={color("accent")} />}
        title={
          newKeySecret
            ? t("settings.apiKeys.keyCreatedCopyItNow")
            : t("settings.apiKeys.newApiKey2")
        }
        description={
          newKeySecret ? t("settings.apiKeys.thisTokenWonTBe") : undefined
        }
        footer={
          newKeySecret ? (
            <>
              <Button
                variant="normal"
                onPress={async () => {
                  await Clipboard.setStringAsync(newKeySecret);
                  toast.success(t("settings.apiKeys.apiKeyCopied"));
                }}
                icon={<CopyIcon />}
              >
                {t("settings.apiKeys.copy")}
              </Button>
              <Button onPress={closeCreate}>
                {t("settings.apiKeys.done")}
              </Button>
            </>
          ) : (
            <Button
              onPress={handleCreate}
              loading={createBusy}
              disabled={!keyName.trim() || !keyUserId}
            >
              {t("settings.apiKeys.create")}
            </Button>
          )
        }
      >
        <SheetBody>
          {newKeySecret ? (
            <Text className="font-mono text-small text-fg" selectable>
              {newKeySecret}
            </Text>
          ) : (
            <View className="gap-3">
              <Field label={t("settings.apiKeys.name")}>
                <Input
                  value={keyName}
                  onChangeText={setKeyName}
                  placeholder={t("settings.apiKeys.eGCiPipeline")}
                  autoCapitalize="none"
                  autoFocus
                />
              </Field>

              <Field label={t("settings.apiKeys.user")}>
                {users.length === 0 ? (
                  <Text className="text-small text-fg-dim">
                    {t("settings.apiKeys.noUsersAvailable")}
                  </Text>
                ) : (
                  <Select
                    value={keyUserId}
                    onChange={setKeyUserId}
                    options={users.map((u) => ({
                      value: getUserId(u),
                      label: u.username,
                      description: u.is_admin
                        ? t("settings.apiKeys.admin")
                        : undefined,
                    }))}
                  />
                )}
              </Field>

              <Field
                label={t("settings.apiKeys.expiresAtOptional")}
                hint={t("settings.apiKeys.yearMonthDay")}
                error={dateError}
              >
                <Input
                  value={expiresAt}
                  onChangeText={handleExpiresChange}
                  placeholder={t("settings.apiKeys.yyyyMmDd")}
                  keyboardType="number-pad"
                  maxLength={10}
                />
              </Field>
            </View>
          )}
        </SheetBody>
      </Sheet>
    </SettingsScreen>
  );
}
