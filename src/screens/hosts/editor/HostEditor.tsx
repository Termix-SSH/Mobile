import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, View } from "react-native";
import {
  AdvancedBlock,
  Button,
  ErrorLine,
  Field,
  FieldRow,
  FormHeader,
  InlineView,
  Input,
  Label,
  NavRow,
  Pane,
  SectionCard,
  Segmented,
  SettingRow,
  Switch,
  Text,
  digits,
  useBottomInset,
  useConfirm,
} from "@/ui";
import { SIZES } from "@/constants/tokens";
import { useOpenHost } from "@/screens/hosts/useOpenHost";
import { useHostWrites } from "@/screens/hosts/useHostWrites";
import { useWindowInfo } from "@/utils/window-class";
import { useThemeColor } from "@/contexts/ThemeContext";
import {
  useHostEditorSections,
  useHostToggles,
  type HostEditorContext,
  type HostEditorSectionDef,
  type HostFormValues,
  type HostToggleDef,
} from "@/core/features";
import { useRepositories } from "@/core/data/hooks";
import { useActiveAccount } from "@/core/accounts";
import { formDefaults, type FormDefaults } from "@/core/hosts/defaults/form";
import type { DefaultsIndex } from "@/core/hosts/defaults/resolve";
import {
  ORIGINS,
  ORIGIN_HELP,
  ORIGIN_LABELS,
  originInputs,
  originOf,
  planConnection,
  saveOrigin,
  type ConnectionOrigin,
} from "@/core/transport";
import type { TestTarget } from "@/core/transport/test";
import { toast } from "@/utils/toast";
import type { Credential, SSHHost } from "@/types";
import {
  TestResultView,
  testStatus,
  useConnectionTest,
} from "@/screens/hosts/TestConnection";
import { AuthFields } from "./AuthFields";
import { ColorIconField } from "./ColorIconField";
import { JumpHostsField } from "./JumpHostsField";
import { ParentHostField } from "./ParentHostField";
import { TagsField } from "./TagsField";
import {
  applyFormDefaults,
  EMPTY_FORM,
  folderUnder,
  formErrors,
  formFromHost,
  keepEdits,
  payloadFromForm,
  sortSections,
  visibleSections,
  type HostEditorForm,
} from "./model";
import { deviceWord } from "@/utils/device-word";
import { t as tr } from "@/i18n";
import { toUserMessage } from "@/core/errors";

/** Narrower than this, a list beside the form leaves the form too little. */
const SECTION_LIST_MIN_WIDTH = 700;

export default function HostEditor({
  visible,
  host,
  draft,
  onClose,
  onSaved,
}: {
  visible: boolean;
  host: SSHHost | null;
  draft?: Partial<SSHHost>;
  onClose: () => void;
  onSaved: () => void;
}) {
  const color = useThemeColor();
  const bottom = useBottomInset();
  const confirm = useConfirm();
  const repos = useRepositories();
  const account = useActiveAccount();
  const toggles = useHostToggles();
  const openHost = useOpenHost();
  const writes = useHostWrites(repos);
  // The section list needs room beside the form, which a sidebar can take.
  const [room, setRoom] = useState(0);
  const wide =
    useWindowInfo().isWide && (room === 0 || room >= SECTION_LIST_MIN_WIDTH);
  const allSections = useHostEditorSections();
  const isEdit = !!host;
  const picksOrigin = account.kind === "server";

  const [form, setForm] = useState<HostEditorForm>(EMPTY_FORM);
  const [sectionValues, setSectionValues] = useState<
    Record<string, HostFormValues>
  >({});
  const [credentials, setCredentials] = useState<Credential[]>([]);
  const [allHosts, setAllHosts] = useState<SSHHost[]>([]);
  // Shows the parent host picker in place of the folder.
  const [underHost, setUnderHost] = useState(false);
  const [saving, setSaving] = useState<"save" | "connect" | null>(null);
  // Errors show under their fields once a save was tried.
  const [tried, setTried] = useState(false);
  // On a tablet one section shows, picked in the list at the left.
  const [picked, setPicked] = useState("host");
  const [loading, setLoading] = useState(false);
  const [connectFrom, setConnectFrom] = useState<ConnectionOrigin>("auto");
  const savedOrigin = useRef<ConnectionOrigin>("auto");
  const savedSudo = useRef("");
  // What a new host was filled with from the defaults.
  const [filled, setFilled] = useState<FormDefaults>({});
  const defaultsIndex = useRef<DefaultsIndex | null>(null);
  // What the editor opened with, to tell when there are unsaved changes.
  const startForm = useRef("");
  const startValues = useRef("");
  // The host with its secrets, once loaded.
  const [full, setFull] = useState<SSHHost | null>(null);

  const set = useCallback(
    (patch: Partial<HostEditorForm>) => setForm((f) => ({ ...f, ...patch })),
    [],
  );

  const test = useConnectionTest(() => testTarget());
  const resetTest = test.reset;

  // Open: load lists, the full host with its secrets, and the defaults.
  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    repos.credentials.list().then(
      (list) => !cancelled && setCredentials(list),
      () => {},
    );
    repos.hosts.list().then(
      (list) => !cancelled && setAllHosts(list),
      () => {},
    );
    setConnectFrom("auto");
    savedOrigin.current = "auto";
    savedSudo.current = "";
    setFilled({});
    setFull(null);
    setTried(false);
    setPicked("host");

    const read = (source: Partial<SSHHost> | null) => {
      const next = formFromHost(source, toggles);
      const values: Record<string, HostFormValues> = {};
      for (const section of allSections) {
        values[section.id] = section.editor.read(
          (source as SSHHost | null) ?? null,
        );
      }
      startForm.current = JSON.stringify(next);
      startValues.current = JSON.stringify(values);
      return { form: next, values };
    };
    const start = read(host ?? draft ?? null);
    setForm(start.form);
    setUnderHost(start.form.parentHostId != null);
    setSectionValues(start.values);

    if (host) {
      setLoading(true);
      if (picksOrigin) {
        originOf(account.id, host)
          .then((o) => {
            if (cancelled) return;
            savedOrigin.current = o;
            setConnectFrom(o);
          })
          .catch(() => {});
      }
      repos.hosts
        .get(host.id)
        .then((full) => {
          if (cancelled || !full) return;
          setFull(full);
          savedSudo.current = full.sudoPassword ?? "";
          const loaded = read(full);
          setForm((f) => keepEdits(loaded.form, f, start.form));
          setSectionValues((now) =>
            Object.fromEntries(
              Object.entries(loaded.values).map(([id, values]) => [
                id,
                keepEdits(values, now[id] ?? {}, start.values[id] ?? {}),
              ]),
            ),
          );
        })
        .catch(() => {})
        .finally(() => !cancelled && setLoading(false));
    } else {
      const { folder, parentHostId } = start.form;
      if (repos.hostDefaults) {
        Promise.all([
          repos.hostDefaults.index(),
          parentHostId != null ? repos.hosts.list() : [],
        ])
          .then(([index, list]) => {
            if (cancelled) return;
            defaultsIndex.current = index;
            const found = formDefaults(
              index,
              parentHostId != null ? folderUnder(list, parentHostId) : folder,
            );
            setFilled(found);
            setForm((f) => {
              const next = applyFormDefaults(f, found, {});
              // A port a link names stays, 22 too.
              if (draft?.port) next.port = String(draft.port);
              startForm.current = JSON.stringify(next);
              return next;
            });
          })
          .catch(() => {});
      }
    }
    return () => {
      cancelled = true;
      // A test of this host is not one of the next.
      resetTest();
    };
    // Sections and toggles are read once per open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, host, draft, repos, account.id]);

  // A new host follows the defaults of the folder it is going into. A
  // sub-host follows its parent's folder.
  const changePlace = (
    patch: Partial<Pick<HostEditorForm, "folder" | "parentHostId">>,
  ) => {
    if (isEdit || !defaultsIndex.current) {
      set(patch);
      return;
    }
    const next = { ...form, ...patch };
    const found = formDefaults(
      defaultsIndex.current,
      next.parentHostId != null
        ? folderUnder(allHosts, next.parentHostId)
        : next.folder,
    );
    setForm((f) => applyFormDefaults({ ...f, ...patch }, found, filled));
    setFilled(found);
  };
  const changeFolder = (folder: string) => changePlace({ folder });
  const switchPlace = () => {
    if (underHost) changePlace({ parentHostId: null });
    setUnderHost(!underHost);
  };

  const otherHosts = useMemo(
    () => allHosts.filter((h) => h.id !== host?.id),
    [allHosts, host?.id],
  );
  const context: HostEditorContext = useMemo(
    () => ({ isEdit, otherHosts, toggles: form.toggles }),
    [isEdit, otherHosts, form.toggles],
  );
  const shown = useMemo(
    () => sortSections(visibleSections(allSections, form)),
    [allSections, form],
  );
  const byGroup = (group: HostEditorSectionDef["group"]) =>
    shown.filter((s) => s.group === group);
  const protocolToggles = toggles.filter((t) => t.group === "protocol");
  const featureToggles = toggles.filter((t) => t.group === "feature");
  const anyProtocol =
    form.enableSsh || protocolToggles.some((t) => !!form.toggles[t.key]);

  const dirty = () =>
    JSON.stringify(form) !== startForm.current ||
    JSON.stringify(sectionValues) !== startValues.current;

  const onBeforeClose = async () =>
    !dirty() ||
    (await confirm({
      title: tr("hosts.editor.hostEditor.leaveWithoutSaving"),
      description: tr("hosts.editor.hostEditor.yourChangesToThisHost"),
      confirmLabel: tr("hosts.editor.hostEditor.leave"),
      destructive: true,
    }));

  const errors = formErrors(form, toggles, host);
  const sectionErrors = Object.fromEntries(
    shown.flatMap((section) => {
      const message = section.editor.validate?.(
        sectionValues[section.id] ?? {},
      );
      return message ? [[section.id, message]] : [];
    }),
  ) as Record<string, string>;
  const problems =
    Object.keys(errors).length + Object.keys(sectionErrors).length;

  /** The tablet list entry a problem is under. */
  const firstProblem = () => {
    if (errors.ip || errors.port) return "host";
    if (errors.protocol) return "protocols";
    if (errors.username || errors.credential) return "auth";
    const section = shown.find((s) => sectionErrors[s.id]);
    if (!section) return "host";
    if (section.group === "protocol") return section.id;
    return section.group === "feature" ? "more" : section.group;
  };

  const handleSave = async (connect: boolean) => {
    if (problems > 0) {
      setTried(true);
      setPicked(firstProblem());
      return;
    }
    const payload = payloadFromForm({
      form,
      host: full ?? host,
      toggles,
      sections: allSections,
      sectionValues,
      filledDefaults: filled,
      savedSudo: savedSudo.current,
    });
    setSaving(connect ? "connect" : "save");
    try {
      const saved =
        isEdit && host
          ? await repos.hosts.update(host.id, payload)
          : await repos.hosts.create(payload);
      if (picksOrigin && anyProtocol && connectFrom !== savedOrigin.current) {
        await saveOrigin(account.id, saved.id, connectFrom).catch((e) =>
          toast.error(
            tr("hosts.editor.hostEditor.couldNotSaveHowThis"),
            e?.message,
          ),
        );
      }
      toast.success(
        isEdit
          ? tr("hosts.editor.hostEditor.hostSaved")
          : tr("hosts.editor.hostEditor.hostAdded"),
      );
      onSaved();
      if (connect) await openHost(saved);
    } catch (e: any) {
      toast.error(
        toUserMessage(e, tr("hosts.editor.hostEditor.couldNotSaveTheHost")),
      );
    } finally {
      setSaving(null);
    }
  };

  const handleDelete = async () => {
    if (host && (await writes.remove(host))) onClose();
  };

  async function testTarget(): Promise<TestTarget | string> {
    if (!form.ip.trim())
      return tr("hosts.editor.hostEditor.enterTheHostSAddress");
    if (!form.enableSsh) return tr("hosts.editor.hostEditor.turnOnSshToTest");
    let { username, authType, password, key, keyPassword } = form;
    let certificate: string | undefined;
    if (authType === "credential") {
      const cred = form.credentialId
        ? await repos.credentials.get(form.credentialId).catch(() => null)
        : null;
      if (!cred) return tr("hosts.editor.hostEditor.pickACredentialFirst");
      authType = cred.key ? "key" : "password";
      password = cred.password ?? "";
      key = cred.key ?? "";
      keyPassword = cred.keyPassword ?? "";
      certificate = cred.certPublicKey || undefined;
      if (!username.trim()) username = cred.username ?? "";
    }
    if (isEdit && authType === "password" && !password)
      password = full?.password ?? "";
    return {
      hostId: host?.id,
      name: form.name || form.ip,
      ip: form.ip,
      port: parseInt(form.port, 10) || 22,
      username,
      authType,
      password,
      key,
      keyPassword,
      certificate,
      jumpHostIds: form.jumpHosts,
    };
  }

  const editorOf = (section: HostEditorSectionDef) => {
    const Editor = section.editor.component;
    return (
      <>
        <Editor
          host={full ?? host}
          value={sectionValues[section.id] ?? {}}
          context={context}
          onChange={(patch) =>
            setSectionValues((all) => ({
              ...all,
              [section.id]: { ...(all[section.id] ?? {}), ...patch },
            }))
          }
        />
        {tried && sectionErrors[section.id] ? (
          <ErrorLine>{sectionErrors[section.id]}</ErrorLine>
        ) : null}
      </>
    );
  };

  const renderExtra = (section: HostEditorSectionDef) => {
    const Icon = section.icon;
    const failed = tried && !!sectionErrors[section.id];
    return (
      <AdvancedBlock
        // Remounts open when a save finds something wrong inside.
        key={`${section.id}:${failed}`}
        label={section.label}
        defaultOpen={failed}
        icon={Icon ? <Icon color={color("fg-dim")} /> : undefined}
      >
        <View className="pt-3">{editorOf(section)}</View>
      </AdvancedBlock>
    );
  };

  const toggleRows = (list: HostToggleDef[], last: boolean) =>
    list.map((t, i) => (
      <SettingRow
        key={t.key}
        label={t.label}
        description={t.description}
        last={last && i === list.length - 1}
      >
        <Switch
          testID={`toggle-${t.key}`}
          checked={!!form.toggles[t.key]}
          accessibilityLabel={t.label}
          onChange={(v) => set({ toggles: { ...form.toggles, [t.key]: v } })}
        />
      </SettingRow>
    ));

  const shownErrors = tried ? errors : {};
  const cards: { id: string; label: string; card: React.ReactNode }[] = [];
  const addCard = (
    id: string,
    label: string,
    body: React.ReactNode,
    Icon?: HostEditorSectionDef["icon"],
  ) =>
    cards.push({
      id,
      label,
      card: (
        <SectionCard
          key={id}
          title={label}
          icon={Icon ? <Icon color={color("fg-dim")} /> : undefined}
          bodyClassName="gap-3 p-3"
        >
          {body}
        </SectionCard>
      ),
    });

  addCard(
    "host",
    tr("hosts.editor.hostEditor.host"),
    <>
      <Field label={tr("hosts.editor.hostEditor.name")}>
        <Input
          value={form.name}
          onChangeText={(name) => set({ name })}
          placeholder={tr("hosts.editor.hostEditor.myServer")}
          testID="host-name"
        />
      </Field>
      <FieldRow>
        <View className="flex-1">
          <Field
            label={tr("hosts.editor.hostEditor.address")}
            error={shownErrors.ip}
          >
            <Input
              value={form.ip}
              onChangeText={(ip) => set({ ip })}
              testID="host-address"
              placeholder="192.168.1.10"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
            />
          </Field>
        </View>
        <View className="w-short-field">
          <Field
            label={tr("hosts.editor.hostEditor.port")}
            error={shownErrors.port}
          >
            <Input
              value={form.port}
              onChangeText={(v) => set({ port: digits(v) })}
              keyboardType="number-pad"
              testID="host-port"
              placeholder="22"
            />
          </Field>
        </View>
      </FieldRow>
      {!isEdit &&
      filled.port !== undefined &&
      form.port === String(filled.port) ? (
        <Text className="text-small text-fg-dim">
          {tr("hosts.editor.hostEditor.portAndUsernameComeFrom")}
        </Text>
      ) : null}
      {underHost ? (
        <ParentHostField
          value={form.parentHostId}
          onChange={(parentHostId) => changePlace({ parentHostId })}
          selfId={host?.id}
          hosts={otherHosts}
        />
      ) : (
        <Field label={tr("hosts.editor.hostEditor.folder")}>
          <Input
            value={form.folder}
            onChangeText={changeFolder}
            placeholder={tr("hosts.editor.hostEditor.production")}
          />
        </Field>
      )}
      <Button variant="link" className="-ml-3 self-start" onPress={switchPlace}>
        {underHost
          ? tr("hosts.editor.hostEditor.useAFolderInstead")
          : tr("hosts.editor.hostEditor.putItUnderAHost")}
      </Button>
      <TagsField tags={form.tags} onChange={(tags) => set({ tags })} />
      <SettingRow label={tr("hosts.editor.hostEditor.pinToTop")} last>
        <Switch
          checked={form.pin}
          accessibilityLabel={tr("hosts.editor.hostEditor.pinToTop")}
          onChange={(pin) => set({ pin })}
        />
      </SettingRow>
      <Field label={tr("hosts.editor.hostEditor.notes")}>
        <Input
          value={form.notes}
          onChangeText={(notes) => set({ notes })}
          multiline
          placeholder={tr(
            "hosts.editor.hostEditor.anythingWorthRememberingAboutThis",
          )}
        />
      </Field>
      <AdvancedBlock label={tr("hosts.editor.hostEditor.colorAndIcon")}>
        <ColorIconField
          color={form.color}
          icon={form.icon}
          onChange={(patch) => set(patch)}
        />
      </AdvancedBlock>
      {byGroup("host").map(renderExtra)}
    </>,
  );

  addCard(
    "protocols",
    tr("hosts.editor.hostEditor.protocols"),
    <>
      <View>
        <SettingRow
          label="SSH"
          description={tr("hosts.editor.hostEditor.terminalFilesAndMore")}
          last={protocolToggles.length === 0}
        >
          <Switch
            testID="toggle-enableSsh"
            checked={form.enableSsh}
            accessibilityLabel="SSH"
            onChange={(enableSsh) => set({ enableSsh })}
          />
        </SettingRow>
        {toggleRows(protocolToggles, true)}
      </View>
      {shownErrors.protocol ? (
        <ErrorLine>{shownErrors.protocol}</ErrorLine>
      ) : null}
      {picksOrigin && anyProtocol ? (
        <Field
          label={tr("hosts.editor.hostEditor.connectFrom")}
          hint={
            planConnection(
              connectFrom,
              originInputs(account.id, true, {
                id: host?.id ?? 0,
                authType: form.enableSsh ? form.authType : "none",
              }),
            ).blocked?.reason ?? ORIGIN_HELP[connectFrom]
          }
        >
          <Segmented<ConnectionOrigin>
            value={connectFrom}
            onChange={setConnectFrom}
            options={ORIGINS.map((id) => ({
              value: id,
              label: ORIGIN_LABELS[id],
            }))}
          />
        </Field>
      ) : null}
      {anyProtocol ? (
        <JumpHostsField
          value={form.jumpHosts}
          onChange={(jumpHosts) => set({ jumpHosts })}
          selfId={host?.id}
          hosts={otherHosts}
        />
      ) : null}
    </>,
  );

  if (form.enableSsh) {
    addCard(
      "auth",
      tr("hosts.editor.hostEditor.authentication"),
      <AuthFields
        form={form}
        set={set}
        credentials={credentials}
        isEdit={isEdit}
        errors={shownErrors}
      />,
    );
    if (featureToggles.length > 0 || byGroup("ssh").length > 0) {
      addCard(
        "ssh",
        "SSH",
        <>
          {featureToggles.length > 0 ? (
            <View>
              <Label>{tr("hosts.editor.hostEditor.features")}</Label>
              {toggleRows(featureToggles, true)}
            </View>
          ) : null}
          {byGroup("ssh").map(renderExtra)}
        </>,
      );
    }
  }
  for (const section of byGroup("protocol")) {
    addCard(section.id, section.label, editorOf(section), section.icon);
  }
  if (byGroup("feature").length > 0) {
    addCard(
      "more",
      tr("hosts.editor.hostEditor.more"),
      byGroup("feature").map(renderExtra),
    );
  }

  const current = cards.find((c) => c.id === picked) ?? cards[0];
  const originNote =
    picksOrigin && connectFrom === "server" && test.result
      ? tr("hosts.editor.hostEditor.theTestRunsFromThis", { deviceWord })
      : null;
  const status =
    tried && problems > 0 ? (
      <ErrorLine>
        {tr("hosts.editor.hostEditor.fixProblems", { count: problems })}
      </ErrorLine>
    ) : (
      testStatus(test)
    );

  const cancel = async () => (await onBeforeClose()) && onClose();

  return (
    <InlineView
      open={visible}
      onClose={onClose}
      onBeforeClose={onBeforeClose}
      scroll={false}
      bare
      header={
        <FormHeader
          title={
            isEdit
              ? tr("hosts.editor.hostEditor.editHost")
              : tr("hosts.editor.hostEditor.newHost")
          }
          actions={
            <>
              <Button
                loading={saving === "connect"}
                disabled={loading || !!saving}
                onPress={() => void handleSave(true)}
              >
                {tr("hosts.editor.hostEditor.saveAndConnect")}
              </Button>
              <Button
                variant="normal"
                loading={saving === "save"}
                disabled={loading || !!saving}
                onPress={() => void handleSave(false)}
              >
                {tr("hosts.editor.hostEditor.save")}
              </Button>
              {form.enableSsh ? (
                <Button variant="normal" onPress={() => void test.run()}>
                  {test.running
                    ? tr("hosts.editor.hostEditor.stopTest")
                    : tr("hosts.editor.hostEditor.test")}
                </Button>
              ) : null}
            </>
          }
          status={status}
          end={
            <>
              {isEdit && !host?.shared ? (
                <Button variant="danger" onPress={() => void handleDelete()}>
                  {tr("hosts.editor.hostEditor.delete")}
                </Button>
              ) : null}
              <Button variant="normal" onPress={() => void cancel()}>
                {tr("hosts.editor.hostEditor.cancel")}
              </Button>
            </>
          }
        />
      }
    >
      <View
        className="flex-1 flex-row"
        onLayout={(e) => setRoom(e.nativeEvent.layout.width)}
      >
        {wide ? (
          <Pane tone="frame" edge="right" style={{ width: SIZES.sideList }}>
            <ScrollView
              accessibilityLabel={tr("hosts.editor.hostEditor.sections")}
            >
              {cards.map((c) => (
                <NavRow
                  key={c.id}
                  label={c.label}
                  selected={c.id === current.id}
                  onPress={() => setPicked(c.id)}
                />
              ))}
            </ScrollView>
          </Pane>
        ) : null}
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ paddingBottom: bottom }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
        >
          <View className="gap-3 p-3">
            {wide ? current.card : cards.map((c) => c.card)}
            <TestResultView test={test} />
            {originNote ? (
              <Text className="text-small text-fg-dim">{originNote}</Text>
            ) : null}
          </View>
        </ScrollView>
      </View>
    </InlineView>
  );
}
