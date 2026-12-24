import { View } from "react-native";
import {
  AdvancedBlock,
  Card,
  Field,
  Input,
  ListRow,
  PasswordInput,
  Rows,
  Select,
  Text,
} from "@/ui";
import { useActiveAccount } from "@/core/accounts";
import { useFeatureContext } from "@/core/features";
import {
  BrowserSignInFields,
  isBrowserSignIn,
  useBrowserSignInTabs,
} from "@/screens/hosts/BrowserSignIn";
import { KeyInput } from "@/screens/hosts/keys/KeyInput";
import { isSecretRef } from "@/core/secret-refs";
import { serverAuthPlugin } from "@/core/transport/local/auth-support";
import type { AuthType, Credential } from "@/types";
import type { HostEditorForm } from "./model";
import { deviceWord } from "@/utils/device-word";
import { t } from "@/i18n";

type Patch = Partial<HostEditorForm>;

export function AuthFields({
  form,
  set,
  credentials,
  isEdit,
  errors = {},
}: {
  form: HostEditorForm;
  set: (patch: Patch) => void;
  credentials: Credential[];
  isEdit: boolean;
  /** Shown under their fields. */
  errors?: { username?: string; credential?: string };
}) {
  const account = useActiveAccount();
  const { client } = useFeatureContext();
  const tailscalePlugin = serverAuthPlugin("tailscale");
  const tailscaleOn =
    !!client &&
    !!tailscalePlugin &&
    client.supports({ plugin: tailscalePlugin, pluginApiOnly: true });
  const signInTabs = useBrowserSignInTabs(form.authType);
  const credentialUser = credentials.find(
    (c) => c.id === form.credentialId,
  )?.username;

  return (
    <View className="gap-3">
      <Field
        label={t("hosts.editor.authFields.username")}
        error={errors.username}
        hint={
          form.authType === "credential" && credentialUser && !form.username
            ? t("hosts.editor.authFields.fromTheCredential", { credentialUser })
            : undefined
        }
      >
        <Input
          testID="host-username"
          value={form.username}
          onChangeText={(username) => set({ username })}
          placeholder={
            form.authType === "credential" && credentialUser
              ? credentialUser
              : "root"
          }
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="username"
        />
      </Field>

      <Field label={t("hosts.editor.authFields.signInWith")}>
        <Select<AuthType>
          value={form.authType}
          onChange={(authType) => set({ authType })}
          options={[
            {
              value: "password",
              label: t("hosts.editor.authFields.password"),
            },
            { value: "key", label: t("hosts.editor.authFields.key") },
            {
              value: "credential",
              label: t("hosts.editor.authFields.credential"),
            },
            { value: "none", label: t("hosts.editor.authFields.none") },
            ...(tailscaleOn || form.authType === "tailscale"
              ? [
                  {
                    value: "tailscale" as const,
                    label: t("hosts.editor.authFields.tailscale"),
                  },
                ]
              : []),
            ...signInTabs.map((tab) => ({ value: tab.id, label: tab.label })),
          ]}
        />
      </Field>

      {isBrowserSignIn(form.authType) ? (
        <BrowserSignInFields
          authType={form.authType}
          vaultProfileId={form.vaultProfileId}
          onVaultProfile={(vaultProfileId) => set({ vaultProfileId })}
        />
      ) : null}

      {form.authType === "tailscale" ? (
        <View className="gap-2">
          <Text className="text-small text-fg-dim">
            {t("hosts.editor.authFields.connectsWithTailscaleSshNo")}
          </Text>
          {tailscaleOn ? null : (
            <Text className="text-small text-fg-dim">
              {t("hosts.editor.authFields.tailscaleIsNotOnFor", {
                value:
                  account.kind === "local"
                    ? t("common.thisDeviceLower", { deviceWord })
                    : t("hosts.editor.authFields.thisServer"),
              })}
            </Text>
          )}
        </View>
      ) : null}

      {form.authType === "password" ? (
        <Field
          label={t("hosts.editor.authFields.password")}
          hint={
            isSecretRef(form.password)
              ? t("hosts.editor.authFields.lookedUpByTheServer")
              : undefined
          }
        >
          <PasswordInput
            testID="host-password"
            value={form.password}
            onChangeText={(password) => set({ password })}
            placeholder={
              isEdit
                ? t("hosts.editor.authFields.unchangedIfBlank")
                : t("hosts.editor.authFields.password")
            }
            autoCapitalize="none"
            autoCorrect={false}
            textContentType="password"
          />
        </Field>
      ) : null}

      {form.authType === "key" ? (
        <KeyInput
          value={form.key}
          passphrase={form.keyPassword}
          onChange={(patch) => set(patch)}
          isEdit={isEdit}
        />
      ) : null}

      {form.authType === "credential" ? (
        <Field
          label={t("hosts.editor.authFields.credential")}
          error={errors.credential}
        >
          {credentials.length === 0 ? (
            <Text className="py-2 text-small text-fg-dim">
              {t("hosts.editor.authFields.noCredentialsYetTapThe")}
            </Text>
          ) : (
            <Card>
              <Rows>
                {credentials.map((c) => (
                  <ListRow
                    key={c.id}
                    title={c.name}
                    meta={[
                      c.username,
                      c.authType === "key"
                        ? t("hosts.editor.authFields.key")
                        : t("hosts.editor.authFields.password"),
                    ]
                      .filter(Boolean)
                      .join(" | ")}
                    selected={form.credentialId === c.id}
                    onPress={() => set({ credentialId: c.id })}
                    accessibilityLabel={t(
                      "hosts.editor.authFields.useCredential",
                      { name: c.name },
                    )}
                  />
                ))}
              </Rows>
            </Card>
          )}
        </Field>
      ) : null}

      <AdvancedBlock defaultOpen={!!form.sudoPassword}>
        <Field
          label={t("hosts.editor.authFields.sudoPassword")}
          hint={t("hosts.editor.authFields.typedIntoSudoPromptsWhen")}
        >
          <PasswordInput
            value={form.sudoPassword}
            onChangeText={(sudoPassword) => set({ sudoPassword })}
            placeholder={t("hosts.editor.authFields.notSet")}
            autoCapitalize="none"
            autoCorrect={false}
          />
        </Field>
      </AdvancedBlock>
    </View>
  );
}
