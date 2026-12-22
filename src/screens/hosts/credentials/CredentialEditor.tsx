import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, View } from "react-native";
import { CopyIcon, KeyIcon, ServerIcon, UploadIcon } from "@/ui/icons";
import * as Clipboard from "expo-clipboard";
import * as DocumentPicker from "expo-document-picker";
import {
  AdvancedBlock,
  Button,
  ErrorLine,
  Field,
  FormHeader,
  InlineView,
  Input,
  PasswordInput,
  SectionCard,
  Segmented,
  Select,
  Sheet,
  SheetRow,
  Text,
  useBottomInset,
  useConfirm,
} from "@/ui";
import { useDeleteCredential } from "@/screens/hosts/useDeleteCredential";
import { useFeatureContext } from "@/core/features";
import { useRepositories } from "@/core/data/hooks";
import {
  generateKeyPair,
  PHONE_KEY_TYPES,
  type PhoneKeyType,
} from "@/core/keys/generate";
import type { TestTarget } from "@/core/transport/test";
import { readLocalText } from "@/utils/localFile";
import { keyStatus } from "@/utils/keyImport";
import { toast } from "@/utils/toast";
import type { Credential, CredentialData, SSHHost } from "@/types";
import { KeyInput } from "@/screens/hosts/keys/KeyInput";
import {
  TestResultView,
  testStatus,
  useConnectionTest,
} from "@/screens/hosts/TestConnection";
import { TagsField } from "@/screens/hosts/editor/TagsField";
import { checkCertificate } from "./cert";
import {
  credentialErrors,
  credentialPayload,
  EMPTY_CREDENTIAL,
  formFromCredential,
  parseTestAddress,
  type CredentialForm,
} from "./model";
import { deviceWord } from "@/utils/device-word";
import { t } from "@/i18n";

type KeySource = "load" | "generate";
type GenType = PhoneKeyType | "rsa2048" | "rsa4096";

export default function CredentialEditor({
  visible,
  credential,
  onClose,
  onSaved,
}: {
  visible: boolean;
  credential: Credential | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const bottom = useBottomInset();
  const confirm = useConfirm();
  const repos = useRepositories();
  const remove = useDeleteCredential();
  const { client } = useFeatureContext();
  const serverKeyTools = !!client?.api.keys.canMakeRsa();
  const isEdit = !!credential;

  const [form, setForm] = useState<CredentialForm>(EMPTY_CREDENTIAL);
  // The saved key, kept out of the form so it isn't shown or sent again.
  const [savedKey, setSavedKey] = useState("");
  const [source, setSource] = useState<KeySource>("load");
  const [genType, setGenType] = useState<GenType>("ed25519");
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  // Errors show under their fields once a save was tried.
  const [tried, setTried] = useState(false);
  const [testAddress, setTestAddress] = useState("");
  const [testHostId, setTestHostId] = useState<number>();
  const [pickHost, setPickHost] = useState(false);
  const [hosts, setHosts] = useState<SSHHost[]>([]);
  const start = useRef("");

  const set = useCallback(
    (patch: Partial<CredentialForm>) => setForm((f) => ({ ...f, ...patch })),
    [],
  );

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    const first = formFromCredential(credential);
    setForm(first);
    setSavedKey("");
    setSource("load");
    setTestAddress("");
    setTestHostId(undefined);
    setTried(false);
    start.current = JSON.stringify(first);
    repos.hosts.list().then(
      (list) => !cancelled && setHosts(list),
      () => {},
    );
    if (credential) {
      repos.credentials
        .get(credential.id)
        .then((full) => {
          if (cancelled || !full) return;
          const filled = formFromCredential(full);
          setSavedKey(full.key ?? "");
          setForm(filled);
          start.current = JSON.stringify(filled);
        })
        .catch(() => {});
    }
    return () => {
      cancelled = true;
    };
  }, [visible, credential, repos]);

  const activeKey = form.key || savedKey;
  const status = useMemo(
    () => keyStatus(activeKey, form.keyPassword),
    [activeKey, form.keyPassword],
  );
  const cert = useMemo(
    () =>
      checkCertificate(
        form.certPublicKey,
        status.kind === "ok" ? status.keyType : null,
      ),
    [form.certPublicKey, status],
  );

  const genOptions = [
    ...PHONE_KEY_TYPES,
    ...(serverKeyTools
      ? [
          {
            id: "rsa2048" as const,
            label: t("hosts.credentials.credentialEditor.rsa2048"),
          },
          {
            id: "rsa4096" as const,
            label: t("hosts.credentials.credentialEditor.rsa4096"),
          },
        ]
      : []),
  ];

  const generate = async () => {
    if (activeKey) {
      const ok = await confirm({
        title: t("hosts.credentials.credentialEditor.replaceTheKey"),
        description: t("hosts.credentials.credentialEditor.theNewKeyTakesThe"),
        confirmLabel: t("hosts.credentials.credentialEditor.replace"),
        destructive: true,
      });
      if (!ok) return;
    }
    setGenerating(true);
    try {
      let next: { privateKey: string; publicKey: string };
      if (genType === "ed25519" || genType === "ecdsa") {
        // Lets the button show its spinner before the work starts.
        await new Promise((r) => setTimeout(r, 0));
        next = generateKeyPair(genType, {
          passphrase: form.keyPassword || undefined,
          comment: form.name.trim() || "termix",
        });
      } else {
        if (!client)
          throw new Error(
            t("hosts.credentials.credentialEditor.rsaKeysNeedALinked"),
          );
        next = await client.api.keys.makeRsaKeyPair(
          genType === "rsa4096" ? 4096 : 2048,
          {
            passphrase: form.keyPassword || undefined,
            comment: form.name.trim() || "termix",
          },
        );
      }
      set({ key: next.privateKey, publicKey: next.publicKey });
      setSource("load");
      toast.success(t("hosts.credentials.credentialEditor.newKeyMadeCopyThe"));
    } catch (e: any) {
      toast.error(
        e?.message ?? t("hosts.credentials.credentialEditor.couldNotMakeAKey"),
      );
    } finally {
      setGenerating(false);
    }
  };

  const pickCert = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.[0]) return;
      set({
        certPublicKey: (await readLocalText(result.assets[0].uri)).trim(),
      });
    } catch {
      toast.error(
        t("hosts.credentials.credentialEditor.couldNotReadThatCertificate"),
      );
    }
  };

  const onBeforeClose = async () =>
    JSON.stringify(form) === start.current ||
    (await confirm({
      title: t("hosts.credentials.credentialEditor.leaveWithoutSaving"),
      description: t(
        "hosts.credentials.credentialEditor.yourChangesToThisCredential",
      ),
      confirmLabel: t("hosts.credentials.credentialEditor.leave"),
      destructive: true,
    }));

  const errors = credentialErrors(form, isEdit, !!savedKey);
  const problems = Object.keys(errors).length;

  const handleSave = async () => {
    if (problems > 0) {
      setTried(true);
      return;
    }
    const payload: CredentialData = credentialPayload(form);
    setSaving(true);
    try {
      if (isEdit && credential) {
        await repos.credentials.update(credential.id, payload);
        toast.success(t("hosts.credentials.credentialEditor.credentialSaved"));
      } else {
        await repos.credentials.create(payload);
        toast.success(t("hosts.credentials.credentialEditor.credentialAdded"));
      }
      onSaved();
    } catch (e: any) {
      toast.error(
        e?.message ||
          t("hosts.credentials.credentialEditor.couldNotSaveTheCredential"),
      );
    } finally {
      setSaving(false);
    }
  };

  const testTarget = async (): Promise<TestTarget | string> => {
    const where = parseTestAddress(testAddress);
    if (!where) return t("hosts.credentials.credentialEditor.enterAHostToTest");
    if (!form.username.trim())
      return t("hosts.credentials.credentialEditor.enterTheUsernameFirst");
    return {
      hostId: testHostId,
      ip: where.ip,
      port: where.port,
      username: form.username,
      authType: form.authType,
      password: form.password,
      key: activeKey,
      keyPassword: form.keyPassword,
      certificate: form.certPublicKey || undefined,
      name: where.ip,
      jumpHostIds: (
        hosts.find((h) => h.id === testHostId)?.jumpHosts ?? []
      ).map((j) => j.hostId),
    };
  };

  const test = useConnectionTest(testTarget);
  const shownErrors = tried ? errors : {};
  const cancel = async () => (await onBeforeClose()) && onClose();
  const handleDelete = async () => {
    if (credential && (await remove(credential))) onClose();
  };
  const statusLine =
    tried && problems > 0 ? (
      <ErrorLine>
        {t("hosts.editor.hostEditor.fixProblems", { count: problems })}
      </ErrorLine>
    ) : (
      testStatus(test)
    );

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
              ? t("hosts.credentials.credentialEditor.editCredential")
              : t("hosts.credentials.credentialEditor.newCredential")
          }
          actions={
            <>
              <Button loading={saving} onPress={() => void handleSave()}>
                {t("hosts.credentials.credentialEditor.save")}
              </Button>
              <Button variant="normal" onPress={() => void test.run()}>
                {test.running
                  ? t("hosts.editor.hostEditor.stopTest")
                  : t("hosts.credentials.credentialEditor.test")}
              </Button>
            </>
          }
          status={statusLine}
          end={
            <>
              {isEdit ? (
                <Button variant="danger" onPress={() => void handleDelete()}>
                  {t("hosts.editor.hostEditor.delete")}
                </Button>
              ) : null}
              <Button variant="normal" onPress={() => void cancel()}>
                {t("hosts.credentials.credentialEditor.cancel")}
              </Button>
            </>
          }
        />
      }
    >
      <ScrollView
        contentContainerStyle={{ paddingBottom: bottom }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
      >
        <View className="gap-3 p-3">
          <SectionCard
            title={t("hosts.credentials.credentialEditor.credential")}
            bodyClassName="gap-3 p-3"
          >
            <Field
              label={t("hosts.credentials.credentialEditor.name")}
              error={shownErrors.name}
            >
              <Input
                value={form.name}
                onChangeText={(name) => set({ name })}
                placeholder={t(
                  "hosts.credentials.credentialEditor.productionKey",
                )}
              />
            </Field>
            <Field label={t("hosts.credentials.credentialEditor.username")}>
              <Input
                value={form.username}
                onChangeText={(username) => set({ username })}
                placeholder="root"
                autoCapitalize="none"
                autoCorrect={false}
                textContentType="username"
              />
            </Field>
            <Field label={t("hosts.credentials.credentialEditor.signInWith")}>
              <Segmented<"password" | "key">
                value={form.authType}
                onChange={(authType) => set({ authType })}
                options={[
                  {
                    value: "password",
                    label: t("hosts.credentials.credentialEditor.password"),
                  },
                  {
                    value: "key",
                    label: t("hosts.credentials.credentialEditor.sshKey"),
                  },
                ]}
              />
            </Field>
            {form.authType === "password" ? (
              <Field label={t("hosts.credentials.credentialEditor.password")}>
                <PasswordInput
                  value={form.password}
                  onChangeText={(password) => set({ password })}
                  placeholder={
                    isEdit
                      ? t("hosts.credentials.credentialEditor.unchangedIfBlank")
                      : t("hosts.credentials.credentialEditor.password")
                  }
                  autoCapitalize="none"
                  autoCorrect={false}
                  textContentType="password"
                />
              </Field>
            ) : null}
          </SectionCard>

          {form.authType === "key" ? (
            <SectionCard
              title={t("hosts.credentials.credentialEditor.key")}
              bodyClassName="gap-3 p-3"
            >
              <Segmented<KeySource>
                value={source}
                onChange={setSource}
                options={[
                  {
                    value: "load",
                    label: t("hosts.credentials.credentialEditor.fileOrPaste"),
                  },
                  {
                    value: "generate",
                    label: t("hosts.credentials.credentialEditor.makeANewKey"),
                  },
                ]}
              />
              {source === "load" ? (
                <>
                  {isEdit && savedKey && !form.key ? (
                    <Text className="text-small text-fg-dim">
                      {t(
                        "hosts.credentials.credentialEditor.aKeyIsSavedChoose",
                      )}
                    </Text>
                  ) : null}
                  <KeyInput
                    value={form.key}
                    passphrase={form.keyPassword}
                    onChange={(patch) => set(patch)}
                    onPublicKey={(publicKey) => set({ publicKey })}
                    isEdit={isEdit && !!savedKey}
                  />
                </>
              ) : (
                <View className="gap-3">
                  <Field
                    label={t("hosts.credentials.credentialEditor.type")}
                    hint={
                      serverKeyTools
                        ? t(
                            "hosts.credentials.credentialEditor.ed25519AndEcdsaAreMade",
                            { deviceWord },
                          )
                        : t(
                            "hosts.credentials.credentialEditor.madeOnThisEd25519Works",
                            { deviceWord },
                          )
                    }
                  >
                    <Select<GenType>
                      value={genType}
                      onChange={setGenType}
                      options={genOptions.map((o) => ({
                        value: o.id,
                        label: o.label,
                      }))}
                    />
                  </Field>
                  <Field
                    label={t("hosts.credentials.credentialEditor.passphrase")}
                    hint={t(
                      "hosts.credentials.credentialEditor.optionalLocksTheNewKey",
                      { deviceWord },
                    )}
                  >
                    <PasswordInput
                      value={form.keyPassword}
                      onChangeText={(keyPassword) => set({ keyPassword })}
                      placeholder={t(
                        "hosts.credentials.credentialEditor.passphrase",
                      )}
                      autoCapitalize="none"
                      autoCorrect={false}
                    />
                  </Field>
                  <Button
                    variant="normal"
                    loading={generating}
                    onPress={generate}
                    icon={<KeyIcon />}
                  >
                    {t("hosts.credentials.credentialEditor.makeKey")}
                  </Button>
                </View>
              )}
              {shownErrors.key ? (
                <ErrorLine>{shownErrors.key}</ErrorLine>
              ) : null}

              <Field
                label={t("hosts.credentials.credentialEditor.publicKey")}
                hint={t("hosts.credentials.credentialEditor.addThisLineToSsh")}
              >
                <Input
                  value={form.publicKey}
                  onChangeText={(publicKey) => set({ publicKey })}
                  multiline
                  placeholder="ssh-ed25519 AAAA..."
                  autoCapitalize="none"
                  autoCorrect={false}
                  className="font-mono text-small"
                />
                <Button
                  variant="normal"
                  disabled={!form.publicKey}
                  onPress={() => {
                    Clipboard.setStringAsync(form.publicKey);
                    toast.success(
                      t("hosts.credentials.credentialEditor.publicKeyCopied"),
                    );
                  }}
                  icon={<CopyIcon />}
                >
                  {t("hosts.credentials.credentialEditor.copyPublicKey")}
                </Button>
              </Field>

              <AdvancedBlock
                label={t("hosts.credentials.credentialEditor.certificate")}
                defaultOpen={!!form.certPublicKey}
              >
                <Text className="text-small text-fg-dim">
                  {t(
                    "hosts.credentials.credentialEditor.aCertificateYourCaSigned",
                  )}
                </Text>
                <Button
                  variant="normal"
                  onPress={pickCert}
                  icon={<UploadIcon />}
                >
                  {t(
                    "hosts.credentials.credentialEditor.chooseCertificateFile",
                  )}
                </Button>
                <Input
                  value={form.certPublicKey}
                  onChangeText={(certPublicKey) => set({ certPublicKey })}
                  multiline
                  placeholder="ssh-ed25519-cert-v01@openssh.com AAAA..."
                  autoCapitalize="none"
                  autoCorrect={false}
                  className="font-mono text-small"
                />
                {cert.kind === "invalid" ? (
                  <ErrorLine>
                    {t(
                      "hosts.credentials.credentialEditor.thisDoesNotLookLike",
                    )}
                  </ErrorLine>
                ) : null}
                {cert.kind === "ok" ? (
                  <View className="gap-1">
                    {cert.lines.map((line) => (
                      <Text key={line} className="text-small text-fg-dim">
                        {line}
                      </Text>
                    ))}
                    {cert.problems.map((line) => (
                      <ErrorLine key={line}>{line}</ErrorLine>
                    ))}
                  </View>
                ) : null}
              </AdvancedBlock>
            </SectionCard>
          ) : null}

          <SectionCard
            title={t("hosts.credentials.credentialEditor.testOnAHost")}
            bodyClassName="gap-3 p-3"
          >
            <Field label={t("hosts.credentials.credentialEditor.hostToTestOn")}>
              <Input
                value={testAddress}
                onChangeText={(v) => {
                  setTestAddress(v);
                  setTestHostId(undefined);
                }}
                placeholder={t("hosts.credentials.credentialEditor.n10005Or")}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
              />
            </Field>
            {hosts.length > 0 ? (
              <Button
                variant="normal"
                onPress={() => setPickHost(true)}
                icon={<ServerIcon />}
              >
                {t("hosts.credentials.credentialEditor.pickASavedHost")}
              </Button>
            ) : null}
            <TestResultView test={test} />
          </SectionCard>

          <AdvancedBlock
            label={t("hosts.credentials.credentialEditor.details")}
          >
            <Field label={t("hosts.credentials.credentialEditor.description")}>
              <Input
                value={form.description}
                onChangeText={(description) => set({ description })}
                placeholder={t(
                  "hosts.credentials.credentialEditor.whatThisCredentialIsFor",
                )}
              />
            </Field>
            <Field label={t("hosts.credentials.credentialEditor.folder")}>
              <Input
                value={form.folder}
                onChangeText={(folder) => set({ folder })}
                placeholder={t("hosts.credentials.credentialEditor.serverKeys")}
              />
            </Field>
            <TagsField tags={form.tags} onChange={(tags) => set({ tags })} />
          </AdvancedBlock>
        </View>
      </ScrollView>

      <Sheet
        visible={pickHost}
        onClose={() => setPickHost(false)}
        title={t("hosts.credentials.credentialEditor.testOnAHost")}
        scroll
      >
        {hosts.map((h) => (
          <SheetRow
            key={h.id}
            label={h.name || h.ip}
            description={`${h.ip}:${h.port}`}
            onPress={() => {
              setTestAddress(`${h.ip}:${h.port}`);
              setTestHostId(h.id);
              setPickHost(false);
            }}
          />
        ))}
      </Sheet>
    </InlineView>
  );
}
