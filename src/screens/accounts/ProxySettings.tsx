import { useState } from "react";
import { View } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import { XIcon } from "@/ui/icons";
import type {
  AccountClient,
  BasicAuth,
  ProxyHeader,
} from "@/core/api/AccountClient";
import { toUserMessage } from "@/core/errors";
import { isNetAvailable } from "@/modules/termix-net";
import {
  AddButton,
  Button,
  Field,
  IconButton,
  Input,
  PasswordInput,
  PromptSheet,
  SectionCard,
  SettingBlock,
  SettingRow,
} from "@/ui";
import { readLocalBase64 } from "@/utils/localFile";
import { toast } from "@/utils/toast";
import { CertPinSettings } from "./CertPinSettings";
import { ProxySignIn } from "./ProxySignIn";
import { deviceWord } from "@/utils/device-word";
import { t } from "@/i18n";

const CF_ID = "CF-Access-Client-Id";
const CF_SECRET = "CF-Access-Client-Secret";

/**
 * How this phone gets through a reverse proxy in front of a server: extra
 * headers (a Cloudflare service token is two of them), basic auth, a client
 * certificate, a pinned server key, or the proxy's own sign in page.
 */
export function ProxySettings({
  client,
  onSaved,
}: {
  client: AccountClient;
  onSaved?: () => void;
}) {
  const [headers, setHeaders] = useState<ProxyHeader[]>(
    () => client.getProxy().customHeaders,
  );
  const [basic, setBasic] = useState<BasicAuth>(
    () => client.getProxy().basicAuth ?? { username: "", password: "" },
  );
  const [saving, setSaving] = useState(false);
  const [certFile, setCertFile] = useState<{
    base64: string;
    name: string | null;
  } | null>(null);
  const [proxyOpen, setProxyOpen] = useState(false);
  const cert = client.clientCert();
  const cookies = client.proxyCookies();

  const setHeader = (index: number, patch: Partial<ProxyHeader>) =>
    setHeaders((list) =>
      list.map((h, i) => (i === index ? { ...h, ...patch } : h)),
    );

  const addCloudflare = () =>
    setHeaders((list) => [
      ...list.filter((h) => h.name !== CF_ID && h.name !== CF_SECRET),
      { name: CF_ID, value: "" },
      { name: CF_SECRET, value: "" },
    ]);

  const save = async () => {
    setSaving(true);
    try {
      await client.setProxy({
        customHeaders: headers.filter((h) => h.name.trim()),
        basicAuth: basic.username.trim()
          ? { username: basic.username.trim(), password: basic.password }
          : null,
      });
      toast.success(t("accounts.proxySettings.proxySettingsSaved"));
      onSaved?.();
    } catch (error) {
      toast.error(
        toUserMessage(error, t("accounts.proxySettings.couldNotSaveTheProxy")),
      );
    } finally {
      setSaving(false);
    }
  };

  const drop = async (work: () => Promise<void>) => {
    try {
      await work();
      onSaved?.();
    } catch (error) {
      toast.error(
        toUserMessage(error, t("accounts.proxySettings.couldNotSaveTheProxy")),
      );
    }
  };

  const pickCert = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        copyToCacheDirectory: true,
        type: ["application/x-pkcs12", "*/*"],
      });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      setCertFile({
        base64: await readLocalBase64(asset.uri),
        name: asset.name ?? null,
      });
    } catch {
      toast.error(t("accounts.proxySettings.couldNotReadThatFile"));
    }
  };

  const importCert = async (passphrase: string) => {
    if (!certFile) return;
    try {
      await client.setClientCert({ ...certFile, passphrase });
      setCertFile(null);
      toast.success(t("accounts.proxySettings.certificateSaved"));
      onSaved?.();
    } catch (error) {
      const code = (error as { code?: string })?.code;
      toast.error(
        code === "BAD_PASSPHRASE"
          ? t("accounts.proxySettings.theFileOrItsPassphrase")
          : toUserMessage(
              error,
              t("accounts.proxySettings.couldNotSaveTheCertificate"),
            ),
      );
    }
  };

  return (
    <View className="gap-3">
      <SectionCard
        title={t("accounts.proxySettings.headers")}
        hint={t("accounts.proxySettings.sentWithEveryRequestTo")}
        bodyClassName="gap-3 p-3"
        footer={
          <Button onPress={save} loading={saving}>
            {t("accounts.proxySettings.saveHeadersAndBasicAuth")}
          </Button>
        }
      >
        {headers.map((header, index) => (
          <View key={index} className="flex-row items-center gap-2">
            <Input
              containerClassName="flex-1"
              placeholder={t("accounts.proxySettings.name")}
              autoCapitalize="none"
              autoCorrect={false}
              value={header.name}
              onChangeText={(name) => setHeader(index, { name })}
            />
            <Input
              containerClassName="flex-1"
              placeholder={t("accounts.proxySettings.value")}
              autoCapitalize="none"
              autoCorrect={false}
              secureTextEntry={/secret|token|key|auth/i.test(header.name)}
              value={header.value}
              onChangeText={(value) => setHeader(index, { value })}
            />
            <IconButton
              small
              icon={XIcon}
              label={t("accounts.proxySettings.removeHeader")}
              onPress={() =>
                setHeaders((list) => list.filter((_, i) => i !== index))
              }
            />
          </View>
        ))}
        <View className="flex-row flex-wrap gap-2">
          <AddButton
            variant="normal"
            onPress={() =>
              setHeaders((list) => [...list, { name: "", value: "" }])
            }
          >
            {t("accounts.proxySettings.addHeader")}
          </AddButton>
          <Button variant="normal" onPress={addCloudflare}>
            {t("accounts.proxySettings.cloudflareServiceToken")}
          </Button>
        </View>
        <Field
          label={t("accounts.proxySettings.basicAuth")}
          hint={t("accounts.proxySettings.forAProxyThatAsks")}
        >
          <Input
            placeholder={t("accounts.proxySettings.userName")}
            autoCapitalize="none"
            autoCorrect={false}
            value={basic.username}
            onChangeText={(username) => setBasic((b) => ({ ...b, username }))}
          />
          <PasswordInput
            placeholder={t("accounts.proxySettings.password")}
            value={basic.password}
            onChangeText={(password) => setBasic((b) => ({ ...b, password }))}
          />
        </Field>
      </SectionCard>

      <SectionCard
        title={t("accounts.proxySettings.clientCertificate")}
        hint={t("accounts.proxySettings.forServersThatAskFor", { deviceWord })}
      >
        {cert ? (
          <SettingRow
            label={cert.name ?? t("accounts.proxySettings.certificate")}
            description={cert.subject ?? undefined}
          >
            <Button
              variant="ghost"
              size="sm"
              onPress={() => void drop(() => client.removeClientCert())}
            >
              {t("accounts.proxySettings.remove")}
            </Button>
          </SettingRow>
        ) : null}
        <SettingBlock>
          <Button
            variant="normal"
            className="self-start"
            onPress={pickCert}
            disabled={!isNetAvailable()}
          >
            {cert
              ? t("accounts.proxySettings.replaceCertificate")
              : t("accounts.proxySettings.pickAP12OrPfx")}
          </Button>
        </SettingBlock>
      </SectionCard>

      <CertPinSettings client={client} onSaved={onSaved} />

      <SectionCard
        title={t("accounts.proxySettings.proxySignIn")}
        hint={t("accounts.proxySettings.forCloudflareAccessAutheliaAuthentik", {
          value: cookies.length
            ? t("accounts.proxySettings.thisIsSignedInTo", { deviceWord })
            : "",
        })}
      >
        <SettingBlock>
          <View className="flex-row flex-wrap gap-2">
            <Button
              variant="normal"
              onPress={() => setProxyOpen(true)}
              disabled={!isNetAvailable()}
            >
              {t("accounts.proxySettings.signInToTheProxy")}
            </Button>
            {cookies.length ? (
              <Button
                variant="ghost"
                onPress={() => void drop(() => client.setProxyCookies([]))}
              >
                {t("accounts.proxySettings.forget")}
              </Button>
            ) : null}
          </View>
        </SettingBlock>
      </SectionCard>

      <PromptSheet
        visible={!!certFile}
        title={t("accounts.proxySettings.certificatePassphrase")}
        description={t("accounts.proxySettings.thePassphraseTheFileWas")}
        placeholder={t("accounts.proxySettings.passphrase")}
        confirmLabel={t("accounts.proxySettings.save")}
        secureTextEntry
        validate={() => true}
        onSubmit={(passphrase) => void importCert(passphrase)}
        onCancel={() => setCertFile(null)}
      />
      <ProxySignIn
        client={client}
        open={proxyOpen}
        onClose={() => setProxyOpen(false)}
        onDone={onSaved}
      />
    </View>
  );
}
