import { useCallback, useEffect, useMemo, useState } from "react";
import { ScrollView } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ChevronRightIcon, ZapIcon } from "@/ui/icons";
import { Screen } from "@/components/Screen";
import { useThemeColor } from "@/contexts/ThemeContext";
import { useRepositories } from "@/core/data/hooks";
import { serverHostId } from "@/core/sync";
import type { SSHHost } from "@/types";
import { toast } from "@/utils/toast";
import {
  ActionRow,
  Badge,
  Button,
  ChoiceRow,
  EmptyState,
  Field,
  Input,
  List,
  ListRow,
  LoadingState,
  SectionCard,
  SettingRow,
  Surface,
  Switch,
  Text,
  useConfirm,
} from "@/ui";
import {
  appliesTo,
  getCatalog,
  getTargets,
  runAction,
  STATE_LABELS,
  useOperationsClient,
  type Action,
  type Outcome,
} from "./api";
import { t } from "@/i18n";
import { toUserMessage } from "@/core/errors";

type Values = Record<string, unknown>;

function initial(action: Action): Values {
  const values: Values = {};
  for (const field of action.inputs) {
    if (field.default !== undefined) values[field.key] = field.default;
  }
  return values;
}

function clean(values: Values): Values {
  return Object.fromEntries(
    Object.entries(values).filter(([, value]) => value !== "" && value != null),
  );
}

/** One action's form: its target, its inputs, a dry run and a run button. */
function ActionForm({
  action,
  hostId,
  onDone,
}: {
  action: Action;
  hostId: number;
  onDone: () => void;
}) {
  const client = useOperationsClient();
  const confirm = useConfirm();
  const [values, setValues] = useState<Values>(() => initial(action));
  const [target, setTarget] = useState("");
  const [targets, setTargets] = useState<{ key: string; name: string }[]>([]);
  const [busy, setBusy] = useState<"dry" | "run" | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  useEffect(() => {
    if (!client || !action.resource) return;
    let live = true;
    const load = async (attempt: number) => {
      const rows = await getTargets(client, action.resource!, hostId).catch(
        () => [],
      );
      if (!live) return;
      if (rows === null && attempt < 8) {
        setTimeout(() => void load(attempt + 1), 1500);
        return;
      }
      setTargets(rows ?? []);
    };
    void load(0);
    return () => {
      live = false;
    };
  }, [client, action.resource, hostId]);

  const run = async (dryRun: boolean) => {
    if (!client) return;
    if (!dryRun && action.risk === "destructive") {
      const ok = await confirm({
        title: action.title,
        description: t("operations.hostActions.thisCanTBeUndone"),
        confirmLabel: t("operations.hostActions.run"),
      });
      if (!ok) return;
    }
    setBusy(dryRun ? "dry" : "run");
    try {
      const result = await runAction(client, action.id, {
        hostId,
        resourceKey: action.scope === "resource" ? target : undefined,
        input: clean(values),
        dryRun,
        confirmed: !dryRun,
      });
      setOutcome(result);
      if (result.status === "pending_approval") {
        toast.info(t("operations.hostActions.sentForApproval"));
      }
    } catch (error) {
      toast.error(
        toUserMessage(error, t("operations.hostActions.theActionCouldNotRun")),
      );
    } finally {
      setBusy(null);
    }
  };

  const shown = action.inputs.filter(
    (field) => !field.requires || values[field.requires] === true,
  );
  const ready = action.scope !== "resource" || !!target;

  return (
    <Surface className="flex-1">
      <ActionRow>
        <Button
          variant={action.risk === "destructive" ? "danger" : "primary"}
          loading={busy === "run"}
          disabled={!ready || !!busy}
          onPress={() => void run(false)}
        >
          {t("operations.hostActions.run")}
        </Button>
        <Button
          variant="normal"
          loading={busy === "dry"}
          disabled={!ready || !!busy}
          onPress={() => void run(true)}
        >
          {t("operations.hostActions.dryRun")}
        </Button>
        <Button variant="ghost" onPress={onDone}>
          {t("operations.hostActions.back")}
        </Button>
      </ActionRow>
      <ScrollView className="flex-1" contentContainerClassName="gap-3 p-3">
        <SectionCard
          title={action.title}
          hint={action.description ?? action.pluginName}
          bodyClassName="gap-3 p-3"
        >
          {action.scope === "resource" &&
            (targets.length > 0 ? (
              <ChoiceRow
                label={t("operations.hostActions.target")}
                value={target}
                options={targets.map((row) => ({
                  value: row.key,
                  label: row.name,
                }))}
                onChange={setTarget}
              />
            ) : (
              <Field
                label={t("operations.hostActions.target")}
                hint={t("operations.hostActions.theItemOnTheHost")}
              >
                <Input
                  value={target}
                  onChangeText={setTarget}
                  autoCapitalize="none"
                />
              </Field>
            ))}
          {shown.map((field) =>
            field.type === "boolean" ? (
              <SettingRow
                key={field.key}
                label={field.label}
                description={field.description}
              >
                <Switch
                  checked={values[field.key] === true}
                  onChange={(value) =>
                    setValues({ ...values, [field.key]: value })
                  }
                />
              </SettingRow>
            ) : field.type === "select" && field.options ? (
              <ChoiceRow
                key={field.key}
                label={field.label}
                value={String(values[field.key] ?? "")}
                options={field.options.map((option) => ({
                  value: option.value,
                  label: field.optionLabels?.[option.value] ?? option.value,
                }))}
                onChange={(value) =>
                  setValues({ ...values, [field.key]: value })
                }
              />
            ) : (
              <Field
                key={field.key}
                label={field.required ? `${field.label} *` : field.label}
                hint={field.description}
              >
                <Input
                  value={
                    values[field.key] === undefined
                      ? ""
                      : String(values[field.key])
                  }
                  onChangeText={(text) =>
                    setValues({ ...values, [field.key]: text })
                  }
                  secureTextEntry={field.type === "secret"}
                  multiline={field.type === "textarea" || field.type === "json"}
                  keyboardType={field.type === "number" ? "numeric" : "default"}
                  autoCapitalize="none"
                />
              </Field>
            ),
          )}
        </SectionCard>
        {outcome ? (
          <SectionCard
            title={STATE_LABELS[outcome.status] ?? outcome.status}
            bodyClassName="p-3"
          >
            <Text selectable className="text-normal text-fg-dim">
              {outcome.summary ?? outcome.error ?? ""}
            </Text>
          </SectionCard>
        ) : null}
      </ScrollView>
    </Surface>
  );
}

/** Every action any plugin offers for one host, in one list. */
export default function HostActions() {
  const router = useRouter();
  const client = useOperationsClient();
  const repos = useRepositories();
  const color = useThemeColor();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [host, setHost] = useState<SSHHost | null | undefined>(undefined);
  const [serverId, setServerId] = useState<number | null>(null);
  const [actions, setActions] = useState<Action[] | null>(null);
  const [picked, setPicked] = useState<Action | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    repos.hosts
      .get(Number(id))
      .then(setHost)
      .catch(() => setHost(null));
  }, [id, repos]);

  const load = useCallback(async () => {
    if (!client || !host) return;
    try {
      setServerId(await serverHostId(client.accountId, host));
      setActions((await getCatalog(client)).actions);
      setError("");
    } catch (e) {
      setError(
        toUserMessage(e, t("operations.hostActions.couldNotLoadActions")),
      );
    }
  }, [client, host]);

  useEffect(() => {
    void load();
  }, [load]);

  const usable = useMemo(
    () =>
      (actions ?? []).filter((action) =>
        appliesTo(action, host?.pluginSettings),
      ),
    [actions, host],
  );

  return (
    <Screen
      title={t("operations.hostActions.actions")}
      subtitle={host?.name || host?.ip}
      onBack={() => (picked ? setPicked(null) : router.back())}
    >
      {picked && serverId !== null ? (
        <ActionForm
          action={picked}
          hostId={serverId}
          onDone={() => setPicked(null)}
        />
      ) : error ? (
        <EmptyState className="flex-1" title={error} />
      ) : !actions ? (
        <LoadingState className="flex-1" />
      ) : usable.length === 0 ? (
        <EmptyState
          className="flex-1"
          title={t("operations.hostActions.noActionsForThisHost")}
          hint={t("operations.hostActions.turnOnAPluginLike")}
        />
      ) : (
        <ScrollView contentContainerClassName="p-3">
          <List>
            {usable.map((action) => (
              <ListRow
                key={action.id}
                title={action.title}
                icon={<ZapIcon color={color("fg-dim")} />}
                meta={action.pluginName}
                badges={
                  action.risk === "read" ? undefined : (
                    <Badge
                      variant={
                        action.risk === "destructive" ? "error" : "neutral"
                      }
                    >
                      {action.risk === "destructive"
                        ? t("operations.hostActions.destructive")
                        : t("operations.hostActions.changes")}
                    </Badge>
                  )
                }
                trailing={<ChevronRightIcon color={color("fg-dim")} />}
                onPress={() => setPicked(action)}
              />
            ))}
          </List>
        </ScrollView>
      )}
    </Screen>
  );
}
