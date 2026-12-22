import { useState, useEffect, useCallback } from "react";
import { ScrollView, RefreshControl } from "react-native";
import { useRouter } from "expo-router";
import {
  DeviceDesktopIcon,
  DeviceMobileIcon,
  GlobeIcon,
  TrashIcon,
  SignOutIcon,
} from "@/ui/icons";
import {
  Button,
  EmptyState,
  IconButton,
  List,
  ListRow,
  LoadingState,
  Sheet,
  Text,
  useConfirm,
} from "@/ui";
import { useBottomInset } from "@/ui/bottom-inset";
import { useThemeColor } from "@/contexts/ThemeContext";
import { toast } from "@/utils/toast";
import { apiOf, useActiveClient } from "@/core/accounts";
import { SettingsScreen } from "./SettingsScreen";
import { t } from "@/i18n";

interface Session {
  id: string;
  userId: string;
  username?: string;
  deviceType: string;
  deviceInfo: string;
  createdAt: string;
  expiresAt: string;
  lastActiveAt: string;
  jwtToken: string;
  isRevoked?: boolean;
}

function deviceIcon(deviceType: string) {
  const type = (deviceType ?? "").toLowerCase();
  if (type.includes("mobile") || type.includes("app")) return DeviceMobileIcon;
  if (type.includes("desktop") || type.includes("electron"))
    return DeviceDesktopIcon;
  return GlobeIcon;
}

function formatDate(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export default function ActiveSessions() {
  const client = useActiveClient();
  const router = useRouter();
  const bottom = useBottomInset();
  const confirm = useConfirm();
  const color = useThemeColor();

  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [revokeAllDialog, setRevokeAllDialog] = useState(false);
  const [revokeAllBusy, setRevokeAllBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [sessRes, userRes] = await Promise.all([
        apiOf(client).users.getSessions(),
        apiOf(client).auth.getUserInfo(),
      ]);
      setSessions(sessRes?.sessions ?? []);
      setUserId(userRes?.userId ?? null);
    } catch {
      toast.error(t("settings.activeSessions.failedToLoadSessions"));
    }
  }, [client]);

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, [load]);

  const handleRevoke = async (sessionId: string) => {
    try {
      await apiOf(client).users.revokeSession(sessionId);
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      toast.success(t("settings.activeSessions.sessionRevoked"));
    } catch {
      toast.error(t("settings.activeSessions.failedToRevokeSession"));
    }
  };

  const handleRevokeAll = async () => {
    if (!userId) return;
    setRevokeAllBusy(true);
    try {
      await apiOf(client).users.revokeAllUserSessions(userId);
      setSessions([]);
      setRevokeAllDialog(false);
      toast.success(t("settings.activeSessions.allSessionsRevoked"));
    } catch {
      toast.error(t("settings.activeSessions.failedToRevokeAllSessions"));
    } finally {
      setRevokeAllBusy(false);
    }
  };

  const revoke = async (sessionId: string) => {
    const ok = await confirm({
      title: t("settings.activeSessions.revokeSession2"),
      description: t("settings.activeSessions.thisWillSignOutThat"),
      confirmLabel: t("settings.activeSessions.revoke"),
    });
    if (ok) void handleRevoke(sessionId);
  };

  return (
    <SettingsScreen
      title={t("settings.activeSessions.activeSessions")}
      onBack={() => router.back()}
      headerRight={
        sessions.length > 0 ? (
          <IconButton
            icon={SignOutIcon}
            label={t("settings.activeSessions.signOutAllOtherSessions")}
            onPress={() => setRevokeAllDialog(true)}
          />
        ) : null
      }
    >
      {loading ? (
        <LoadingState />
      ) : (
        <ScrollView
          contentContainerStyle={{ paddingBottom: bottom }}
          contentContainerClassName="p-3"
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
          {sessions.length === 0 ? (
            <EmptyState
              title={t("settings.activeSessions.noActiveSessionsFound")}
            />
          ) : (
            <List>
              {sessions.map((session) => {
                const Icon = deviceIcon(session.deviceType);
                return (
                  <ListRow
                    key={session.id}
                    icon={<Icon color={color("fg-dim")} />}
                    title={
                      session.deviceInfo ||
                      session.deviceType ||
                      t("settings.activeSessions.unknownDevice")
                    }
                    meta={
                      <Text
                        numberOfLines={2}
                        className="text-small text-fg-dim"
                      >
                        {[
                          t("settings.activeSessions.lastActive", {
                            lastActiveAt: formatDate(session.lastActiveAt),
                          }),
                          t("settings.activeSessions.created", {
                            createdAt: formatDate(session.createdAt),
                          }),
                        ].join(" | ")}
                      </Text>
                    }
                    end={
                      <IconButton
                        icon={TrashIcon}
                        label={t("settings.activeSessions.revokeSession")}
                        onPress={() => void revoke(session.id)}
                      />
                    }
                  />
                );
              })}
            </List>
          )}
        </ScrollView>
      )}

      <Sheet
        visible={revokeAllDialog}
        onClose={() => setRevokeAllDialog(false)}
        icon={<SignOutIcon color={color("error")} />}
        title={t("settings.activeSessions.revokeAllSessions")}
        description={t("settings.activeSessions.thisWillSignOutEvery")}
        footer={
          <Button
            variant="danger"
            onPress={handleRevokeAll}
            loading={revokeAllBusy}
          >
            {t("settings.activeSessions.revokeAll")}
          </Button>
        }
      />
    </SettingsScreen>
  );
}
