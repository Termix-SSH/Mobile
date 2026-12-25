import { View } from "react-native";
import {
  Field,
  FieldRow,
  Input,
  Select,
  SettingRow,
  Switch,
  Text,
  digits,
} from "@/ui";
import type {
  HostEditorSectionDef,
  HostFormTabProps,
  HostFormValues,
} from "@/core/features/types";
import type { RemoteFilesProtocol } from "@/core/api/modules/files";
import type { SSHHost, SSHHostData } from "@/types";
import { deviceWord } from "@/utils/device-word";
import { t } from "@/i18n";
import { REMOTE_FILES } from "./remote";

const DEFAULT_PORT: Record<RemoteFilesProtocol, number> = {
  ftp: 21,
  webdav: 443,
  smb: 445,
};

/** The settings each protocol keeps on the host, and what an unset one means. */
const SETTINGS: Record<RemoteFilesProtocol, HostFormValues> = {
  ftp: { ftpSecure: "none", ftpAllowSelfSigned: false },
  webdav: { webdavHttps: true, webdavPath: "", webdavAllowSelfSigned: false },
  smb: { smbShare: "", smbDomain: "" },
};

const portOf = (protocol: RemoteFilesProtocol, values: HostFormValues) =>
  protocol === "webdav" && values.webdavHttps === false
    ? 80
    : DEFAULT_PORT[protocol];

interface SavedLogin {
  authType?: string;
  username?: string | null;
  password?: string | null;
}

export function readRemote(
  protocol: RemoteFilesProtocol,
  host: SSHHost | null,
): HostFormValues {
  const saved = host?.pluginSettings?.["file-manager"] ?? {};
  const login = (host?.protocolAuth?.[protocol] ?? {}) as SavedLogin;
  const port = Number(saved[`${protocol}Port`]);
  const values: HostFormValues = {
    port: port > 0 ? String(port) : "",
    authType: login.authType ?? "direct",
    user: login.username ?? "",
    password: login.password ?? "",
  };
  for (const [key, unset] of Object.entries(SETTINGS[protocol]))
    values[key] = saved[key] ?? unset;
  return values;
}

export function writeRemote(
  protocol: RemoteFilesProtocol,
  value: HostFormValues,
  payload: SSHHostData,
): void {
  const settings: HostFormValues = {
    // 0 follows the default, which for WebDAV depends on HTTPS.
    [`${protocol}Port`]:
      Number(value.port) ||
      (protocol === "webdav" ? 0 : DEFAULT_PORT[protocol]),
  };
  for (const key of Object.keys(SETTINGS[protocol])) {
    const v = value[key];
    settings[key] = typeof v === "string" ? v.trim() : v;
  }
  payload.pluginSettingsPatch = {
    ...payload.pluginSettingsPatch,
    "file-manager": {
      ...payload.pluginSettingsPatch?.["file-manager"],
      ...settings,
    },
  };
  // A saved login picked on the web stays as it is.
  if (value.authType === "credential") return;
  const none = value.authType === "none";
  payload.fileLogins = {
    ...payload.fileLogins,
    [protocol]: {
      authType: none ? "none" : "direct",
      username: none ? "" : String(value.user ?? "").trim(),
      password: none ? "" : String(value.password ?? ""),
    },
  };
}

function section(protocol: RemoteFilesProtocol) {
  function RemoteFields({ value, onChange, context }: HostFormTabProps) {
    const text = (key: string) => ({
      value: String(value[key] ?? ""),
      onChangeText: (v: string) => onChange({ [key]: v }),
      autoCapitalize: "none" as const,
      autoCorrect: false,
    });
    const toggle = (key: string) => (
      <Switch
        checked={value[key] === true}
        onChange={(on) => onChange({ [key]: on })}
      />
    );
    const secure =
      protocol === "ftp"
        ? value.ftpSecure !== "none"
        : protocol === "webdav" && value.webdavHttps !== false;
    return (
      <View className="gap-3">
        {protocol === "ftp" ? (
          <Field label={t("fileManager.remoteSection.security")}>
            <Select
              value={String(value.ftpSecure)}
              onChange={(ftpSecure) => onChange({ ftpSecure })}
              options={[
                {
                  value: "none",
                  label: t("fileManager.remoteSection.securityNone"),
                },
                {
                  value: "explicit",
                  label: t("fileManager.remoteSection.securityExplicit"),
                },
                {
                  value: "implicit",
                  label: t("fileManager.remoteSection.securityImplicit"),
                },
              ]}
            />
          </Field>
        ) : null}
        {protocol === "webdav" ? (
          <>
            <SettingRow label={t("fileManager.remoteSection.useHttps")}>
              {toggle("webdavHttps")}
            </SettingRow>
            <Field
              label={t("fileManager.remoteSection.path")}
              hint={t("fileManager.remoteSection.pathHint")}
            >
              <Input
                {...text("webdavPath")}
                placeholder="/remote.php/dav/files/me"
              />
            </Field>
          </>
        ) : null}
        {protocol === "smb" ? (
          <>
            <Field
              label={t("fileManager.remoteSection.share")}
              hint={t("fileManager.remoteSection.shareHint")}
            >
              <Input {...text("smbShare")} placeholder="media" />
            </Field>
            <Field label={t("fileManager.remoteSection.domain")}>
              <Input {...text("smbDomain")} placeholder="WORKGROUP" />
            </Field>
          </>
        ) : null}
        {secure ? (
          <SettingRow
            label={t("fileManager.remoteSection.selfSigned")}
            description={t("fileManager.remoteSection.selfSignedHint")}
          >
            {toggle(
              protocol === "ftp"
                ? "ftpAllowSelfSigned"
                : "webdavAllowSelfSigned",
            )}
          </SettingRow>
        ) : null}
        <Field label={t("fileManager.remoteSection.port")}>
          <Input
            value={String(value.port ?? "")}
            onChangeText={(v) => onChange({ port: digits(v) })}
            keyboardType="number-pad"
            placeholder={String(portOf(protocol, value))}
          />
        </Field>
        {value.authType === "credential" ? (
          <Text className="text-small text-fg-dim">
            {t("fileManager.remoteSection.savedLogin")}
          </Text>
        ) : (
          <>
            <SettingRow label={t("fileManager.remoteSection.noLogin")}>
              <Switch
                checked={value.authType === "none"}
                onChange={(on) =>
                  onChange({ authType: on ? "none" : "direct" })
                }
              />
            </SettingRow>
            {value.authType !== "none" ? (
              <FieldRow>
                <Field
                  label={t("fileManager.remoteSection.username")}
                  className="flex-1"
                >
                  <Input {...text("user")} />
                </Field>
                <Field
                  label={t("fileManager.remoteSection.password")}
                  className="flex-1"
                >
                  <Input
                    {...text("password")}
                    secureTextEntry
                    textContentType="password"
                    placeholder={
                      context.isEdit
                        ? t("fileManager.remoteSection.unchangedIfBlank")
                        : undefined
                    }
                  />
                </Field>
              </FieldRow>
            ) : null}
          </>
        )}
        <Text className="text-small text-fg-dim">
          {t("fileManager.remoteSection.throughServer", { deviceWord })}
        </Text>
      </View>
    );
  }
  RemoteFields.displayName = `RemoteFields(${protocol})`;
  return RemoteFields;
}

export function remoteFilesSection(
  protocol: RemoteFilesProtocol,
  order: number,
): HostEditorSectionDef {
  const { label, toggle } = REMOTE_FILES[protocol];
  return {
    id: `files-${protocol}`,
    label,
    group: "protocol",
    order,
    toggle,
    editor: {
      read: (host) => readRemote(protocol, host),
      write: (value, payload) => writeRemote(protocol, value, payload),
      validate: (value) =>
        !value.port || (Number(value.port) > 0 && Number(value.port) <= 65535)
          ? null
          : t("remoteDesktop.hostSections.portMustBeFrom1", { label }),
      component: section(protocol),
    },
  };
}
