import { useEffect, useMemo, useState } from "react";
import { RefreshControl, ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { Blocks, TriangleAlert } from "lucide-react-native";
import {
  accountLabel,
  accounts as accountStore,
  useAccounts,
  useClient,
} from "@/core/accounts";
import type { PluginNote } from "@/core/api/modules/pluginRegistry";
import { features } from "@/core/features";
import { fitMessage } from "@/core/plugins/compat";
import { pluginLists, type PluginRow } from "@/core/plugins/list";
import { viewLabel } from "@/core/plugins/webview";
import { frameDevice } from "@/features/plugin-webview/device";
import { hasPluginSettings } from "@/screens/plugins/PluginSettingsView";
import {
  Badge,
  Button,
  EmptyState,
  InlineView,
  ListRow,
  Section,
  Tabs,
  Text,
} from "@/ui";
import type { ListRowTone } from "@/ui";
import { useThemeColor } from "@/contexts/ThemeContext";
import { Screen } from "@/components/Screen";
import { t } from "@/i18n";

function tone(row: PluginRow): ListRowTone {
  if (row.problem) return "warning";
  return row.state === "on" ? "brand" : "muted";
}

function newMaintainer(note: PluginNote | undefined): string | null {
  return note?.newMaintainer
    ? t("settings.plugins.newMaintainer", { developer: note.newMaintainer })
    : null;
}

function PluginSection({
  title,
  hint,
  rows,
  notes,
  onOpen,
}: {
  title: string;
  hint?: string;
  rows: PluginRow[];
  notes: Record<string, PluginNote>;
  onOpen: (row: PluginRow) => void;
}) {
  if (rows.length === 0) return null;
  return (
    <Section title={title} hint={hint} bodyClassName="" className="mb-5">
      {rows.map((row, index) => {
        const parts = [row.stateLabel];
        if (row.problem && row.problem !== row.stateLabel) {
          parts.push(row.problem);
        }
        const maintainer = newMaintainer(notes[row.plugin.id]);
        if (maintainer) parts.push(maintainer);
        return (
          <ListRow
            key={row.plugin.id}
            index={index}
            tone={tone(row)}
            dimmed={row.state === "off"}
            title={row.name}
            badges={
              row.plugin.version ? (
                <Badge variant="muted">{row.plugin.version}</Badge>
              ) : null
            }
            meta={parts.join(" | ")}
            onPress={() => onOpen(row)}
          />
        );
      })}
    </Section>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row gap-3 border-b border-border/40 py-2">
      <Text className="w-28 text-meta text-muted-foreground">{label}</Text>
      <Text className="flex-1 text-meta text-foreground">{value}</Text>
    </View>
  );
}

/** What to know about one plugin, and the ways into it. */
function Detail({
  row,
  frozen,
  note,
  onPage,
  onSettings,
}: {
  row: PluginRow;
  frozen: boolean;
  note?: PluginNote;
  onPage: (view: string) => void;
  onSettings: () => void;
}) {
  const color = useThemeColor();
  const { plugin, frame } = row;
  const misfit = frame ? fitMessage(frame.fit, row.name) : null;
  const pages = misfit ? [] : (frame?.views.filter((v) => !v.host) ?? []);
  const onHosts = !misfit && !!frame?.views.some((v) => v.host);
  const settings = hasPluginSettings(plugin);
  const about = [
    frozen ? t("settings.plugins.frozenOne") : null,
    note?.notice ?? null,
    note?.newMaintainer
      ? `${newMaintainer(note)}. ${t("settings.plugins.switchOnTheWeb")}`
      : null,
  ].filter((line): line is string => !!line);
  return (
    <>
      {row.problem ? (
        <View className="flex-row gap-2 border border-warning/40 bg-warning/10 p-3">
          <TriangleAlert size={16} color={color("warning")} />
          <View className="flex-1 gap-1">
            <Text weight="bold" className="text-sm text-foreground">
              {misfit?.title ?? row.problem}
            </Text>
            {misfit?.hint || plugin.lastError ? (
              <Text className="text-meta text-muted-foreground">
                {misfit?.hint ?? plugin.lastError}
              </Text>
            ) : null}
          </View>
        </View>
      ) : null}
      <View>
        <Fact label={t("settings.plugins.state")} value={row.stateLabel} />
        {plugin.version ? (
          <Fact label={t("settings.plugins.version")} value={plugin.version} />
        ) : null}
      </View>
      {about.map((line) => (
        <Text key={line} className="text-meta text-muted-foreground">
          {line}
        </Text>
      ))}
      {onHosts ? (
        <Text className="text-meta text-muted-foreground">
          {t("settings.plugins.openFromAHostS")}
        </Text>
      ) : null}
      {row.state === "on" && !frame && !settings ? (
        <Text className="text-meta text-muted-foreground">
          {t("settings.plugins.noPageInTheApp")}
        </Text>
      ) : null}
      {pages.map((view) => (
        <Button key={view.view} onPress={() => onPage(view.view)}>
          {pages.length === 1
            ? t("settings.plugins.open")
            : t("settings.plugins.openPage", { page: viewLabel(frame!, view) })}
        </Button>
      ))}
      {settings ? (
        <Button variant="muted" onPress={onSettings}>
          {t("settings.plugins.settings")}
        </Button>
      ) : null}
    </>
  );
}

/** Reads a server's plugins again, and what the registry says about them. */
async function refreshPlugins(
  serverId: string | undefined,
): Promise<Record<string, PluginNote>> {
  const client = serverId ? accountStore.client(serverId) : null;
  if (!client) return {};
  await client.refreshEnabledPlugins();
  // The server tells only admins where a plugin came from, and only they may
  // read the registry.
  const admin = client.serverPlugins?.some((plugin) => plugin.tier);
  return admin ? client.api.pluginRegistry.notes() : {};
}

/** The plugins on each linked server. They are managed in the web app. */
export default function Plugins() {
  const router = useRouter();
  const color = useThemeColor();
  const { accounts, active } = useAccounts();
  const servers = accounts.filter((a) => a.kind === "server");
  const [accountId, setAccountId] = useState(active.id);
  const account = servers.find((a) => a.id === accountId) ?? servers[0];
  const client = useClient(account?.id ?? active.id);
  const plugins = client?.serverPlugins ?? null;
  const [openId, setOpenId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [notes, setNotes] = useState<Record<string, PluginNote>>({});
  const serverId = account?.id;

  // An admin may have just turned something on or off.
  useEffect(() => {
    let alive = true;
    void refreshPlugins(serverId).then((next) => {
      if (alive) setNotes(next);
    });
    return () => {
      alive = false;
    };
  }, [serverId]);

  const refresh = async () => {
    setRefreshing(true);
    try {
      setNotes(await refreshPlugins(serverId));
    } finally {
      setRefreshing(false);
    }
  };

  const lists = useMemo(
    () => pluginLists(plugins, features, frameDevice()),
    [plugins],
  );
  const none = !lists.community.length && !lists.frozen.length;
  const frozen = lists.frozen.find((row) => row.plugin.id === openId);
  const opened =
    frozen ?? lists.community.find((row) => row.plugin.id === openId) ?? null;

  const go = (params: { view?: string; settings?: string }) => {
    if (!opened || !account) return;
    setOpenId(null);
    router.push({
      pathname: "/tabs/plugins/[pluginId]",
      params: { pluginId: opened.plugin.id, account: account.id, ...params },
    });
  };

  if (!account) {
    return (
      <Screen
        title={t("settings.plugins.plugins")}
        onBack={() => router.back()}
      >
        <EmptyState
          className="flex-1"
          icon={Blocks}
          title={t("settings.plugins.noServerLinked")}
          hint={t("settings.plugins.pluginsComeFromAServer")}
        />
      </Screen>
    );
  }

  return (
    <Screen title={t("settings.plugins.plugins")} onBack={() => router.back()}>
      {servers.length > 1 ? (
        <Tabs
          fill={false}
          options={servers.map((a) => ({ id: a.id, label: accountLabel(a) }))}
          value={account.id}
          onChange={(id) => {
            setAccountId(id);
            setNotes({});
            setOpenId(null);
          }}
        />
      ) : null}

      <ScrollView
        contentContainerStyle={{ padding: 12, paddingBottom: 40 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            tintColor={color("muted-foreground")}
            colors={[color("muted-foreground")]}
          />
        }
      >
        <Text className="mb-4 text-meta text-muted-foreground">
          {t("settings.plugins.managedOnTheWeb")}
        </Text>
        {none ? (
          <EmptyState
            icon={Blocks}
            title={
              plugins
                ? t("settings.plugins.noPlugins")
                : t("settings.plugins.noPluginList")
            }
            hint={
              plugins
                ? t("settings.plugins.addSomeOnTheWeb", {
                    account: accountLabel(account),
                  })
                : client?.isPluginApi()
                  ? t("settings.plugins.theServerDidNotSend")
                  : t("settings.plugins.serversOlderThan29")
            }
          />
        ) : (
          <>
            <PluginSection
              title={t("settings.plugins.community")}
              rows={lists.community}
              notes={notes}
              onOpen={(row) => setOpenId(row.plugin.id)}
            />
            <PluginSection
              title={t("settings.plugins.noLongerMaintained")}
              hint={t("settings.plugins.frozenAll")}
              rows={lists.frozen}
              notes={notes}
              onOpen={(row) => setOpenId(row.plugin.id)}
            />
          </>
        )}
      </ScrollView>

      <InlineView
        open={!!opened}
        onClose={() => setOpenId(null)}
        title={opened?.name ?? ""}
        subtitle={
          frozen
            ? t("settings.plugins.noLongerMaintained")
            : t("settings.plugins.community")
        }
      >
        {opened ? (
          <Detail
            row={opened}
            frozen={!!frozen}
            note={notes[opened.plugin.id]}
            onPage={(view) => go({ view })}
            onSettings={() => go({ settings: "1" })}
          />
        ) : null}
      </InlineView>
    </Screen>
  );
}
