import { useEffect, useMemo, useState } from "react";
import { FlatList, RefreshControl, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Screen } from "@/components/Screen";
import { useThemeColor } from "@/contexts/ThemeContext";
import type { Recording } from "@/core/api/modules/recordings";
import { useRepositories } from "@/core/data/hooks";
import { serverHostId } from "@/core/sync";
import {
  Badge,
  Button,
  EmptyState,
  ListRow,
  LoadingState,
  Pane,
  SearchBox,
  Select,
  useBottomInset,
} from "@/ui";
import { DeviceCameraVideoIcon } from "@/ui/icons";
import { dateTime } from "@/utils/date-time";
import { t } from "@/i18n";
import { useRecordingsClient } from "./client";
import { clock, RECORDING_TYPES, typeName } from "./format";
import { useRecordings, type Scope } from "./useRecordings";

const ANY = "any";
const DAYS = [1, 7, 30];
const DAY_MS = 86_400_000;

const daysAgo = (days: number) =>
  new Date(Date.now() - days * DAY_MS).toISOString();

function Row({
  recording,
  showPerson,
  onPress,
}: {
  recording: Recording;
  showPerson: boolean;
  onPress: () => void;
}) {
  const color = useThemeColor();
  const facts = [
    typeName(recording.protocol),
    showPerson ? recording.username : null,
    dateTime(recording.startedAt),
    recording.duration === null ? null : clock(recording.duration * 1000),
  ];
  return (
    <ListRow
      title={recording.target ?? t("sessionRecording.list.noHost")}
      icon={<DeviceCameraVideoIcon color={color("fg-dim")} />}
      meta={facts.filter(Boolean).join(" | ")}
      badges={
        <>
          {recording.endedAt ? null : (
            <Badge>{t("sessionRecording.list.live")}</Badge>
          )}
          {recording.hold ? (
            <Badge>{t("sessionRecording.list.onHold")}</Badge>
          ) : null}
        </>
      }
      onPress={onPress}
    />
  );
}

/** The recordings on the server, of one host or all, newest first. */
export default function Recordings() {
  const router = useRouter();
  const color = useThemeColor();
  const bottom = useBottomInset();
  const client = useRecordingsClient();
  const repos = useRepositories();
  const { hostId } = useLocalSearchParams<{ hostId?: string }>();
  const [host, setHost] = useState<{ id: number; name: string } | null>(null);
  const [hostMissing, setHostMissing] = useState(false);
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");
  const [protocol, setProtocol] = useState(ANY);
  const [days, setDays] = useState(ANY);
  const [scope, setScope] = useState<Scope>("everyone");
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setSearch(text.trim()), 250);
    return () => clearTimeout(timer);
  }, [text]);

  // The server knows a synced host by its own id.
  useEffect(() => {
    if (!hostId || !client) return;
    let active = true;
    void (async () => {
      const found = await repos.hosts.get(Number(hostId)).catch(() => null);
      const id = found && (await serverHostId(client.accountId, found));
      if (!active) return;
      if (found && id) setHost({ id, name: found.name || found.ip });
      else setHostMissing(true);
    })();
    return () => {
      active = false;
    };
  }, [hostId, client, repos]);

  const from = useMemo(
    () => (days === ANY ? undefined : daysAgo(Number(days))),
    [days],
  );
  const { recordings, total, error, mayAudit, refresh, loadMore } =
    useRecordings(
      client,
      hostId && !host
        ? null
        : {
            hostId: host?.id,
            protocol: protocol === ANY ? undefined : protocol,
            from,
            search: search || undefined,
          },
      scope,
    );
  const filtered = !!search || protocol !== ANY || days !== ANY;

  const empty = hostMissing ? (
    <EmptyState title={t("sessionRecording.list.hostNotOnServer")} />
  ) : error ? (
    <EmptyState
      icon={DeviceCameraVideoIcon}
      title={error}
      action={
        <Button variant="normal" onPress={() => void refresh()}>
          {t("sessionRecording.list.retry")}
        </Button>
      }
    />
  ) : !recordings ? (
    <LoadingState />
  ) : (
    <EmptyState
      icon={DeviceCameraVideoIcon}
      title={t(
        filtered
          ? "sessionRecording.list.noMatches"
          : "sessionRecording.list.empty",
      )}
      hint={filtered ? undefined : t("sessionRecording.list.emptyHint")}
    />
  );

  return (
    <Screen
      title={t("sessionRecording.title")}
      subtitle={host?.name}
      onBack={() => router.back()}
    >
      <Pane edge="bottom" className="gap-2 p-3">
        <SearchBox
          value={text}
          onChangeText={setText}
          placeholder={t("sessionRecording.list.search")}
        />
        <View className="flex-row gap-2">
          <Select
            className="flex-1"
            title={t("sessionRecording.list.type")}
            value={protocol}
            onChange={setProtocol}
            options={[
              { value: ANY, label: t("sessionRecording.list.anyType") },
              ...RECORDING_TYPES.map((value) => ({
                value,
                label: typeName(value),
              })),
            ]}
          />
          <Select
            className="flex-1"
            title={t("sessionRecording.list.started")}
            value={days}
            onChange={setDays}
            options={[
              { value: ANY, label: t("sessionRecording.list.anyTime") },
              ...DAYS.map((count) => ({
                value: String(count),
                label: t("sessionRecording.list.lastDays", { count }),
              })),
            ]}
          />
        </View>
        {mayAudit ? (
          <Select<Scope>
            title={t("sessionRecording.list.person")}
            value={scope}
            onChange={setScope}
            options={[
              {
                value: "everyone",
                label: t("sessionRecording.list.everyone"),
              },
              { value: "mine", label: t("sessionRecording.list.mine") },
            ]}
          />
        ) : null}
      </Pane>
      <FlatList
        data={hostMissing || error ? [] : (recordings ?? [])}
        keyExtractor={(recording) => String(recording.id)}
        renderItem={({ item }) => (
          <Row
            recording={item}
            showPerson={mayAudit && scope === "everyone"}
            onPress={() =>
              router.push({
                pathname: "/tabs/settings/Recording" as never,
                params: { id: String(item.id) },
              })
            }
          />
        )}
        ListEmptyComponent={empty}
        ListFooterComponent={
          recordings && recordings.length > 0 && recordings.length < total ? (
            <View className="items-center p-3">
              <Button variant="normal" onPress={() => void loadMore()}>
                {t("sessionRecording.list.more")}
              </Button>
            </View>
          ) : null
        }
        contentContainerStyle={{ paddingBottom: bottom }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={color("fg-dim")}
            colors={[color("fg-dim")]}
            onRefresh={async () => {
              setRefreshing(true);
              await refresh();
              setRefreshing(false);
            }}
          />
        }
      />
    </Screen>
  );
}
