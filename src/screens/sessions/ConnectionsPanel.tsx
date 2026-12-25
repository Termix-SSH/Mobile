import { useCallback, useEffect, useState } from "react";
import { RefreshControl, ScrollView } from "react-native";
import { PlugIcon, TerminalIcon, LinkExternalIcon, XIcon } from "@/ui/icons";
import { useIsFocused } from "expo-router";
import { features, useFeatureContext } from "@/core/features";
import { useTerminalSessions } from "@/contexts/TerminalSessionsContext";
import { displayTitle } from "@/contexts/session-tabs";
import { useSessionStatuses } from "@/core/sessions/status";
import {
  Badge,
  Button,
  EmptyState,
  IconButton,
  ListGroup,
  ListRow,
  Text,
  useConfirm,
} from "@/ui";
import { useThemeColor } from "@/contexts/ThemeContext";
import { SSHHost } from "@/types";
import { accounts, api, useActiveAccount } from "@/core/accounts";
import { toast } from "@/utils/toast";
import { usePoll } from "@/core/exec";
import type { ActiveSessionInfo, OpenTabRecord } from "@/core/api/types";
import { t } from "@/i18n";

/**
 * Icon and label for a tab, from a local session type or an open-tabs record
 * type. Unknown types come from plugins the app has no screen for.
 */
function describeTab(tabType: string) {
  const local = features.sessionTab(tabType);
  if (local) return { icon: local.icon, label: local.shortLabel({}) };
  const remote = features.sessionTabForServerType(tabType);
  if (remote) {
    return { icon: remote.tab.icon, label: remote.tab.shortLabel(remote.opts) };
  }
  return { icon: TerminalIcon, label: tabType };
}

/** Whether a server record can be reopened here, and how. */
function restoreTarget(tabType: string) {
  const found = features.sessionTabForServerType(tabType);
  if (!found) return null;
  const ctx = { account: accounts.active(), client: accounts.activeClient() };
  if (!features.canOpen(found.tab.type, found.opts, ctx)) return null;
  return { type: found.tab.type, opts: found.opts };
}

function ConnectionRow({
  isActive,
  isLive,
  tabType,
  name,
  subLabel,
  onSwitch,
  onClose,
  reconnectHint,
}: {
  isActive?: boolean;
  isLive: boolean;
  tabType: string;
  name: string;
  subLabel: string;
  onSwitch: () => void;
  onClose: () => void;
  reconnectHint?: boolean;
}) {
  const color = useThemeColor();
  const { icon: TabIcon, label } = describeTab(tabType);
  const ink = color(isActive ? "selected-fg" : "fg-dim");
  return (
    <ListRow
      selected={isActive}
      onPress={onSwitch}
      tone={isLive ? "ok" : "off"}
      icon={<TabIcon color={ink} />}
      title={name}
      badges={<Badge>{label}</Badge>}
      meta={subLabel}
      trailing={reconnectHint ? <LinkExternalIcon color={ink} /> : undefined}
      end={
        <IconButton
          icon={XIcon}
          label={t("sessions.connectionsPanel.close")}
          onPress={onClose}
        />
      }
    />
  );
}

/**
 * ConnectionsPanel - the central connections surface. Shows tabs open on this
 * device (Open) plus tabs/sessions that exist server-side but aren't open here
 * (Background - e.g. opened on desktop, or backgrounded). Reviving a background
 * tab reconnects to its live backend session when one exists, enabling
 * cross-device tab switching.
 */
export function ConnectionsPanel({
  onClose,
  besideHosts,
}: {
  onClose?: () => void;
  /** The host list is on screen next to this panel. */
  besideHosts?: boolean;
}) {
  const color = useThemeColor();
  // Re-render when plugins turn on or off.
  useFeatureContext();
  const {
    sessions,
    activeSessionId,
    backgroundTabRecords,
    refreshBackgroundTabs,
    setActiveSession,
    removeSession,
    addSession,
    navigateToSessions,
    forgetBackgroundTab,
    closeAllSessions,
  } = useTerminalSessions();
  const confirm = useConfirm();

  const closeAll = async () => {
    const ok = await confirm({
      title: t("sessions.connectionsPanel.closeAllTabs", {
        count: sessions.length,
      }),
      description: t("sessions.connectionsPanel.everySessionEnds"),
      confirmLabel: t("sessions.connectionsPanel.closeAll"),
    });
    if (!ok) return;
    closeAllSessions();
    onClose?.();
  };

  const [activeSessions, setActiveSessions] = useState<ActiveSessionInfo[]>([]);
  const [hosts, setHosts] = useState<SSHHost[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const statuses = useSessionStatuses();
  const accountId = useActiveAccount().id;

  const refresh = async () => {
    const [live] = await Promise.all([
      accounts.activeClient()?.api.openTabs.getActiveSessions() ?? [],
      refreshBackgroundTabs(),
    ]);
    setActiveSessions(live);
  };
  // With no tabs this panel stays mounted behind the other screens.
  usePoll(refresh, { intervalMs: 5000, enabled: useIsFocused() });

  // The server's hosts, to open a tab from another device.
  const loadHosts = useCallback(() => {
    accounts
      .client(accountId)
      ?.api.hosts.getSSHHosts()
      .then((list) => {
        if (accounts.active().id === accountId) setHosts(list);
      })
      .catch(() => {});
  }, [accountId]);
  useEffect(() => {
    setHosts([]);
    loadHosts();
  }, [loadHosts]);

  const sessionByInstance = new Map(
    activeSessions.map((s) => [s.tabInstanceId, s]),
  );

  // Background = server records whose instanceId isn't an open tab here.
  const openInstanceIds = new Set(sessions.map((s) => s.instanceId));
  const backgroundTabs = backgroundTabRecords.filter(
    (r) => !openInstanceIds.has(r.id) && !!restoreTarget(r.tabType),
  );

  const reviveBackground = (record: OpenTabRecord) => {
    const host = hosts.find((h) => h.id === record.hostId);
    const target = restoreTarget(record.tabType);
    if (!host || !target) {
      toast.error(t("sessions.connectionsPanel.hostNotLoaded"));
      loadHosts();
      return;
    }
    const live = sessionByInstance.get(record.id);
    addSession(host, target.type, {
      instanceId: record.id,
      restoredSessionId: live?.sessionId ?? record.backendSessionId ?? null,
      remoteProtocol: target.opts.remoteProtocol,
    });
    navigateToSessions();
    onClose?.();
  };

  const hasAny = sessions.length > 0 || backgroundTabs.length > 0;

  if (!hasAny) {
    return (
      <EmptyState
        className="flex-1"
        icon={PlugIcon}
        title={t("sessions.connectionsPanel.noActiveConnections")}
        hint={
          besideHosts
            ? t("sessions.connectionsPanel.pickAHostFromThe")
            : t("sessions.connectionsPanel.connectToAHostTo")
        }
      />
    );
  }

  return (
    <ScrollView
      className="flex-1"
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={async () => {
            setRefreshing(true);
            await refresh().finally(() => setRefreshing(false));
          }}
          tintColor={color("fg-dim")}
          colors={[color("fg-dim")]}
        />
      }
    >
      {sessions.length > 0 ? (
        <>
          <ListGroup
            count={sessions.length}
            action={
              sessions.length > 1 ? (
                <Button variant="link" size="xs" onPress={closeAll}>
                  {t("sessions.connectionsPanel.closeAll")}
                </Button>
              ) : undefined
            }
          >
            {t("sessions.connectionsPanel.open")}
          </ListGroup>
          {sessions.map((s) => {
            const live = sessionByInstance.get(s.instanceId);
            const state = statuses[s.id]?.state;
            const isLive = state
              ? state === "connected"
              : !features.sessionHas(s.type, "terminal-input") ||
                !!live?.isConnected;
            return (
              <ConnectionRow
                key={s.id}
                isActive={s.id === activeSessionId}
                isLive={isLive}
                tabType={
                  features
                    .sessionTab(s.type)
                    ?.toServerTabType(s, accounts.client(s.accountId)) ?? s.type
                }
                name={displayTitle(s)}
                subLabel={
                  s.host.username
                    ? `${s.host.username}@${s.host.ip}`
                    : s.host.ip
                }
                onSwitch={() => {
                  setActiveSession(s.id);
                  navigateToSessions();
                  onClose?.();
                }}
                onClose={() => removeSession(s.id)}
              />
            );
          })}
        </>
      ) : null}

      {backgroundTabs.length > 0 ? (
        <>
          <ListGroup count={backgroundTabs.length}>
            {t("sessions.connectionsPanel.background")}
          </ListGroup>
          <Text className="p-3 text-small text-fg-dim">
            {t("sessions.connectionsPanel.sessionsFromOtherDevicesOr")}
          </Text>
          {backgroundTabs.map((r) => {
            const host = hosts.find((h) => h.id === r.hostId);
            const live = sessionByInstance.get(r.id);
            return (
              <ConnectionRow
                key={r.id}
                isLive={live?.isConnected ?? false}
                tabType={r.tabType}
                name={r.label.trim() || host?.name || r.label}
                subLabel={
                  live?.isConnected
                    ? t("sessions.connectionsPanel.liveTapToReconnect")
                    : t("sessions.connectionsPanel.tapToReopen")
                }
                reconnectHint
                onSwitch={() => reviveBackground(r)}
                onClose={async () => {
                  await api().openTabs.deleteOpenTab(r.id);
                  forgetBackgroundTab(r.id);
                }}
              />
            );
          })}
        </>
      ) : null}
    </ScrollView>
  );
}
