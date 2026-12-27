import { useCallback, useEffect, useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ShieldIcon, PersonIcon } from "@/ui/icons";
import { Screen } from "@/components/Screen";
import { apiOf, useActiveClient } from "@/core/accounts";
import { useRepositories } from "@/core/data/hooks";
import { serverHostId } from "@/core/sync";
import { useThemeColor } from "@/contexts/ThemeContext";
import type { SSHHost } from "@/types";
import { dateTime } from "@/utils/date-time";
import { toast } from "@/utils/toast";
import {
  Button,
  Checkbox,
  ChoiceRow,
  EmptyState,
  Input,
  ListRow,
  Pane,
  SectionCard,
  Sheet,
  SheetRow,
  Tabs,
  Text,
  useConfirm,
} from "@/ui";
import {
  SHARE_LEVELS,
  getHostAccess,
  getShareTargets,
  levelHint,
  levelLabel,
  revokeHostAccess,
  shareHost,
  targetName,
  updateHostAccess,
  type AccessRecord,
  type ShareLevel,
  type ShareRole,
  type ShareTarget,
  type ShareUser,
} from "./api";
import { useBottomInset } from "@/ui/bottom-inset";
import { SPACE } from "@/constants/tokens";
import { t } from "@/i18n";
import { toUserMessage } from "@/core/errors";

const EXPIRY = [
  { value: "never", hours: 0 },
  { value: "1h", hours: 1 },
  { value: "1d", hours: 24 },
  { value: "7d", hours: 24 * 7 },
  { value: "30d", hours: 24 * 30 },
] as const;
type Expiry = (typeof EXPIRY)[number]["value"];

function untilText(expiresAt: string | null): string {
  if (!expiresAt) return "";
  const date = dateTime(expiresAt);
  return date && t("hostAccess.until", { date });
}

/** Who can use a server host, and sharing it with more people or roles. */
export default function HostAccess() {
  const router = useRouter();
  const client = useActiveClient();
  const repos = useRepositories();
  const confirm = useConfirm();
  const color = useThemeColor();
  const bottom = useBottomInset();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [host, setHost] = useState<SSHHost | null>(null);
  const [serverId, setServerId] = useState<number | null>(null);
  const [access, setAccess] = useState<AccessRecord[] | null>(null);
  const [users, setUsers] = useState<ShareUser[]>([]);
  const [roles, setRoles] = useState<ShareRole[]>([]);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<"user" | "role">("user");
  const [search, setSearch] = useState("");
  const [pickedUsers, setPickedUsers] = useState<Set<string>>(new Set());
  const [pickedRoles, setPickedRoles] = useState<Set<number>>(new Set());
  const [level, setLevel] = useState<ShareLevel>("connect");
  const [expiry, setExpiry] = useState<Expiry>("never");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<AccessRecord | null>(null);

  useEffect(() => {
    repos.hosts
      .get(Number(id))
      .then((found) => {
        setHost(found);
        if (!found) setError(t("hostAccess.couldNotLoad"));
      })
      .catch((e) => setError(toUserMessage(e, t("hostAccess.couldNotLoad"))));
  }, [id, repos]);

  const load = useCallback(async () => {
    if (!client || !host) return;
    try {
      const hostId = await serverHostId(client.accountId, host);
      setServerId(hostId);
      const me = await apiOf(client)
        .auth.getUserInfo()
        .catch(() => null);
      const [list, targets] = await Promise.all([
        getHostAccess(client, hostId),
        getShareTargets(client, me?.userId),
      ]);
      setAccess(list.accessList);
      setUsers(targets.users);
      setRoles(targets.roles);
      setError("");
    } catch (e) {
      setError(toUserMessage(e, t("hostAccess.couldNotLoad")));
    }
  }, [client, host]);

  useEffect(() => {
    void load();
  }, [load]);

  const shownUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q
      ? users.filter((u) => u.username.toLowerCase().includes(q))
      : users;
  }, [users, search]);

  const shownRoles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? roles.filter((r) => r.name.toLowerCase().includes(q)) : roles;
  }, [roles, search]);

  const picked = pickedUsers.size + pickedRoles.size;

  const share = async () => {
    if (!client || serverId === null || picked === 0) return;
    const targets: ShareTarget[] = [
      ...[...pickedUsers].map((uid) => ({ type: "user" as const, id: uid })),
      ...[...pickedRoles].map((rid) => ({ type: "role" as const, id: rid })),
    ];
    setBusy(true);
    try {
      const hours = EXPIRY.find((e) => e.value === expiry)?.hours || undefined;
      await shareHost(client, serverId, targets, level, hours);
      setPickedUsers(new Set());
      setPickedRoles(new Set());
      toast.success(t("hostAccess.shared"));
      await load();
    } catch (e) {
      toast.error(toUserMessage(e, t("hostAccess.couldNotShare")));
    } finally {
      setBusy(false);
    }
  };

  const changeLevel = async (record: AccessRecord, next: ShareLevel) => {
    setEditing(null);
    if (!client || serverId === null || record.permissionLevel === next) return;
    try {
      await updateHostAccess(client, serverId, record.id, next);
      setAccess((prev) =>
        (prev ?? []).map((r) =>
          r.id === record.id ? { ...r, permissionLevel: next } : r,
        ),
      );
      toast.success(t("hostAccess.updated"));
    } catch (e) {
      toast.error(toUserMessage(e, t("hostAccess.couldNotUpdate")));
    }
  };

  const revoke = async (record: AccessRecord) => {
    setEditing(null);
    if (!client || serverId === null) return;
    const ok = await confirm({
      title: t("hostAccess.removeTitle", { name: targetName(record) }),
      description: t("hostAccess.removeHint"),
      confirmLabel: t("hostAccess.remove"),
      destructive: true,
    });
    if (!ok) return;
    try {
      await revokeHostAccess(client, serverId, record.id);
      setAccess((prev) => (prev ?? []).filter((r) => r.id !== record.id));
      toast.success(t("hostAccess.removed"));
    } catch (e) {
      toast.error(toUserMessage(e, t("hostAccess.couldNotRemove")));
    }
  };

  const toggle = <T,>(set: Set<T>, value: T, on: boolean): Set<T> => {
    const next = new Set(set);
    if (on) next.add(value);
    else next.delete(value);
    return next;
  };

  const muted = color("fg-dim");

  return (
    <Screen
      title={t("hostAccess.title")}
      subtitle={host?.name || host?.ip}
      onBack={() => router.back()}
    >
      {error ? (
        <EmptyState title={error} />
      ) : (
        <>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerClassName="gap-3 p-3"
          >
            <SectionCard title={t("hostAccess.whoHasAccess")} bodyClassName="">
              {access === null ? (
                <Text className="p-3 text-small text-fg-dim">
                  {t("hostAccess.loading")}
                </Text>
              ) : access.length === 0 ? (
                <Text className="p-3 text-small text-fg-dim">
                  {t("hostAccess.nobodyYet")}
                </Text>
              ) : null}
              {(access ?? []).map((record) => (
                <ListRow
                  key={record.id}
                  icon={
                    record.targetType === "user" ? (
                      <PersonIcon size={16} color={muted} />
                    ) : (
                      <ShieldIcon size={16} color={muted} />
                    )
                  }
                  title={targetName(record)}
                  meta={
                    <Text className="text-small text-fg-dim">
                      {[
                        levelLabel(record.permissionLevel),
                        untilText(record.expiresAt),
                        record.grantedByUsername
                          ? t("hostAccess.sharedBy", {
                              name: record.grantedByUsername,
                            })
                          : "",
                      ]
                        .filter(Boolean)
                        .join(" | ")}
                    </Text>
                  }
                  onPress={() => setEditing(record)}
                  accessibilityLabel={t("hostAccess.changeAccessFor", {
                    name: targetName(record),
                  })}
                />
              ))}
            </SectionCard>

            <SectionCard title={t("hostAccess.shareWith")} bodyClassName="">
              <View className="gap-2 p-3">
                <Tabs
                  options={[
                    { id: "user", label: t("hostAccess.users") },
                    { id: "role", label: t("hostAccess.roles") },
                  ]}
                  value={tab}
                  onChange={setTab}
                />
                <Input
                  value={search}
                  onChangeText={setSearch}
                  placeholder={
                    tab === "user"
                      ? t("hostAccess.searchUsers")
                      : t("hostAccess.searchRoles")
                  }
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>
              {tab === "user" ? (
                shownUsers.length === 0 ? (
                  <Text className="p-3 text-small text-fg-dim">
                    {t("hostAccess.noUsers")}
                  </Text>
                ) : (
                  shownUsers.map((u) => (
                    <ListRow
                      key={u.id}
                      title={u.username}
                      selected={pickedUsers.has(u.id)}
                      onPress={() =>
                        setPickedUsers((s) => toggle(s, u.id, !s.has(u.id)))
                      }
                      trailing={
                        <Checkbox
                          checked={pickedUsers.has(u.id)}
                          onChange={(on) =>
                            setPickedUsers((s) => toggle(s, u.id, on))
                          }
                          accessibilityLabel={u.username}
                        />
                      }
                    />
                  ))
                )
              ) : shownRoles.length === 0 ? (
                <Text className="p-3 text-small text-fg-dim">
                  {t("hostAccess.noRoles")}
                </Text>
              ) : (
                shownRoles.map((r) => (
                  <ListRow
                    key={r.id}
                    title={r.name}
                    selected={pickedRoles.has(r.id)}
                    onPress={() =>
                      setPickedRoles((s) => toggle(s, r.id, !s.has(r.id)))
                    }
                    trailing={
                      <Checkbox
                        checked={pickedRoles.has(r.id)}
                        onChange={(on) =>
                          setPickedRoles((s) => toggle(s, r.id, on))
                        }
                        accessibilityLabel={r.name}
                      />
                    }
                  />
                ))
              )}
            </SectionCard>

            <SectionCard title={t("hostAccess.options")}>
              <ChoiceRow
                label={t("hostAccess.level")}
                description={levelHint(level)}
                value={level}
                options={SHARE_LEVELS.map((l) => ({
                  value: l,
                  label: levelLabel(l),
                  description: levelHint(l),
                }))}
                onChange={setLevel}
              />
              <ChoiceRow
                label={t("hostAccess.expires")}
                value={expiry}
                options={EXPIRY.map((e) => ({
                  value: e.value,
                  label: t(`hostAccess.expiry.${e.value}`),
                }))}
                onChange={setExpiry}
                last
              />
            </SectionCard>
          </ScrollView>
          <Pane
            edge="top"
            className="px-3 pt-2"
            style={{ paddingBottom: bottom + SPACE[2] }}
          >
            <Button
              onPress={() => void share()}
              loading={busy}
              disabled={picked === 0 || serverId === null}
            >
              {picked === 0
                ? t("hostAccess.pickSomeone")
                : t("hostAccess.shareCount", { count: picked })}
            </Button>
          </Pane>
        </>
      )}

      <Sheet
        visible={!!editing}
        onClose={() => setEditing(null)}
        title={editing ? targetName(editing) : ""}
        scroll
      >
        {editing
          ? SHARE_LEVELS.map((l) => (
              <SheetRow
                key={l}
                label={levelLabel(l)}
                description={levelHint(l)}
                selected={editing.permissionLevel === l}
                onPress={() => void changeLevel(editing, l)}
              />
            ))
          : null}
        {editing ? (
          <SheetRow
            label={t("hostAccess.removeAccess")}
            destructive
            onPress={() => void revoke(editing)}
          />
        ) : null}
      </Sheet>
    </Screen>
  );
}
