import { toUserMessage } from "@/core/errors";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { SettingsScreen } from "@/screens/settings/SettingsScreen";
import { useRepositories } from "@/core/data/hooks";
import { emptyIndex, type DefaultsIndex } from "@/core/hosts/defaults/resolve";
import type { DefaultsTarget } from "@/core/hosts/defaults/store";
import type { Credential } from "@/types";
import { toast } from "@/utils/toast";
import {
  Button,
  ChoiceRow,
  EmptyState,
  Switch,
  Input,
  PromptSheet,
  SectionCard,
  SettingRow,
  Sheet,
  SheetBody,
  SheetRow,
  Text,
} from "@/ui";
import {
  describeRow,
  envText,
  keyRows,
  parseEnvText,
  parseRowText,
  pluginRows,
  sourceLabel,
  type KeyRow,
} from "./model";
import { t } from "@/i18n";

const USER = "__user__";

const targetOf = (choice: string): DefaultsTarget =>
  choice === USER ? { level: "user" } : { level: "folder", folder: choice };

export default function HostDefaults() {
  const router = useRouter();
  const repos = useRepositories();
  const store = repos.hostDefaults;
  const [index, setIndex] = useState<DefaultsIndex>(emptyIndex());
  const [logins, setLogins] = useState<Credential[]>([]);
  const [choice, setChoice] = useState(USER);
  const [editing, setEditing] = useState<KeyRow | null>(null);
  const [envDraft, setEnvDraft] = useState("");
  const [authOpen, setAuthOpen] = useState<KeyRow | null>(null);

  const load = useCallback(async () => {
    if (!store) return;
    try {
      setIndex(await store.index());
      setLogins(await repos.credentials.list().catch(() => []));
    } catch (e) {
      toast.error(toUserMessage(e));
    }
  }, [store, repos]);

  useEffect(() => {
    void load();
    return store?.subscribe(() => void load());
  }, [load, store]);

  const target = useMemo(() => targetOf(choice), [choice]);
  const rows = useMemo(() => keyRows(index, target), [index, target]);
  const extra = useMemo(() => pluginRows(index, target), [index, target]);
  const folderNames = useMemo(
    () => [...index.folders.keys()].sort((a, b) => a.localeCompare(b)),
    [index],
  );
  const loginName = (id: number) => logins.find((l) => l.id === id)?.name;

  const save = async (row: KeyRow, value: unknown) => {
    try {
      await store!.set(target, row.fullKey, value);
    } catch (e: any) {
      toast.error(toUserMessage(e, t("hostDefaults.couldNotSaveTheDefault")));
    }
  };
  const reset = async (row: KeyRow) => {
    try {
      await store!.unset(target, row.fullKey);
    } catch (e: any) {
      toast.error(toUserMessage(e, t("hostDefaults.couldNotResetTheDefault")));
    }
  };

  const open = (row: KeyRow) => {
    if (row.kind === "env") setEnvDraft(envText(row.value));
    if (row.kind === "auth") return setAuthOpen(row);
    setEditing(row);
  };

  const adminCount = index.admin.size;

  if (!store) {
    return (
      <SettingsScreen
        title={t("hostDefaults.hostDefaults")}
        subtitle={t("hostDefaults.newHostsStartFromThese")}
        onBack={() => router.back()}
      >
        <EmptyState
          title={t("hostDefaults.managedOnTheServer")}
          hint={t("hostDefaults.defaultsForThisServerAre")}
        />
      </SettingsScreen>
    );
  }

  return (
    <SettingsScreen
      title={t("hostDefaults.hostDefaults")}
      subtitle={t("hostDefaults.newHostsStartFromThese")}
      onBack={() => router.back()}
    >
      <ScrollView contentContainerClassName="gap-3 p-3">
        <SectionCard>
          <ChoiceRow
            label={t("hostDefaults.level")}
            description={t("hostDefaults.yourDefaultsOrOneFolder")}
            value={choice}
            options={[
              { value: USER, label: t("hostDefaults.myDefaults") },
              ...folderNames.map((name) => ({ value: name, label: name })),
            ]}
            onChange={setChoice}
            last
          />
        </SectionCard>
        <Text className="text-small text-fg-dim">
          {t("hostDefaults.aFolderWinsOverYour", {
            value:
              adminCount > 0
                ? t("hostDefaults.theServerSets", { adminCount })
                : "",
          })}
        </Text>
        <SectionCard title={t("hostDefaults.defaults")}>
          {rows.map((row, i) => (
            <Row
              key={row.fullKey}
              row={row}
              last={i === rows.length - 1}
              loginName={loginName}
              onOpen={() => open(row)}
              onSwitch={(v) => void save(row, v)}
              onReset={() => void reset(row)}
            />
          ))}
        </SectionCard>
        {extra.length > 0 ? (
          <SectionCard title={t("hostDefaults.pluginSettings")}>
            {extra.map((entry, i) => (
              <SettingRow
                key={entry.fullKey}
                label={entry.fullKey}
                last={i === extra.length - 1}
              >
                <Text className="text-normal text-fg-dim" numberOfLines={1}>
                  {entry.text}
                </Text>
              </SettingRow>
            ))}
          </SectionCard>
        ) : null}
      </ScrollView>

      <PromptSheet
        visible={!!editing && editing.kind !== "env"}
        title={editing?.label ?? ""}
        description={editing?.hint}
        defaultValue={
          editing ? String(editing.own ? (editing.value ?? "") : "") : ""
        }
        validate={(v) => parseRowText(editing?.kind ?? "text", v) !== null}
        onCancel={() => setEditing(null)}
        onSubmit={(v) => {
          const row = editing!;
          setEditing(null);
          void save(row, parseRowText(row.kind, v));
        }}
      />
      <Sheet
        visible={editing?.kind === "env"}
        onClose={() => setEditing(null)}
        title={editing?.label ?? ""}
        description={editing?.hint}
        footer={
          <Button
            onPress={() => {
              const row = editing!;
              setEditing(null);
              void save(row, parseEnvText(envDraft));
            }}
          >
            {t("hostDefaults.save")}
          </Button>
        }
      >
        <SheetBody>
          <Input
            value={envDraft}
            onChangeText={setEnvDraft}
            multiline
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="LANG=en_US.UTF-8"
            numberOfLines={5}
          />
        </SheetBody>
      </Sheet>
      <Sheet
        visible={!!authOpen}
        onClose={() => setAuthOpen(null)}
        title={t("hostDefaults.authentication")}
        scroll
      >
        <SheetRow
          label={t("hostDefaults.none")}
          selected={false}
          onPress={() => {
            const row = authOpen!;
            setAuthOpen(null);
            void save(row, { authType: "none" });
          }}
        />
        {logins.map((login) => (
          <SheetRow
            key={login.id}
            label={login.name}
            description={login.username}
            selected={false}
            onPress={() => {
              const row = authOpen!;
              setAuthOpen(null);
              void save(row, {
                authType: "credential",
                credentialId: login.id,
              });
            }}
          />
        ))}
      </Sheet>
    </SettingsScreen>
  );
}

function Row({
  row,
  last,
  loginName,
  onOpen,
  onSwitch,
  onReset,
}: {
  row: KeyRow;
  last: boolean;
  loginName: (id: number) => string | undefined;
  onOpen: () => void;
  onSwitch: (value: boolean) => void;
  onReset: () => void;
}) {
  const note = row.own
    ? row.hint
    : [sourceLabel(row.source), row.hint].filter(Boolean).join(" | ");
  return (
    <SettingRow label={row.label} description={note || undefined} last={last}>
      <View className="flex-row items-center gap-2">
        {row.kind === "switch" ? (
          <Switch
            checked={Boolean(row.value)}
            onChange={onSwitch}
            accessibilityLabel={row.label}
          />
        ) : row.kind === "readonly" ? (
          <Text className="text-normal text-fg-dim">
            {describeRow(row, loginName)}
          </Text>
        ) : (
          <Button
            variant="normal"
            size="sm"
            onPress={onOpen}
            accessibilityLabel={`${row.label}: ${describeRow(row, loginName)}`}
            textClassName={row.own ? undefined : "text-fg-dim"}
          >
            {describeRow(row, loginName)}
          </Button>
        )}
        {row.own && row.kind !== "readonly" ? (
          <Button variant="ghost" size="sm" onPress={onReset}>
            {t("hostDefaults.reset")}
          </Button>
        ) : null}
      </View>
    </SettingRow>
  );
}
