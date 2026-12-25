import { useEffect, useState } from "react";
import { View } from "react-native";
import { SSHHost } from "@/types";
import { useTerminalSessions } from "@/contexts/TerminalSessionsContext";
import {
  Button,
  Field,
  FieldRow,
  Input,
  PasswordInput,
  Segmented,
  SettingRow,
  Sheet,
  SheetBody,
  Switch,
  digits,
} from "@/ui";
import { features } from "@/core/features";
import { toast } from "@/utils/toast";
import { useRepositories } from "@/core/data/hooks";
import { formDefaults } from "@/core/hosts/defaults/form";
import { parseTarget, targetName } from "@/core/hosts/target";
import type { SessionLink } from "@/core/links/session-link";
import { t } from "@/i18n";
import { toUserMessage } from "@/core/errors";

type AuthType = "password" | "key";

/**
 * Quick Connect - open an ad-hoc SSH terminal without saving the host.
 * Builds a transient SSHHost (negative id) and starts a terminal session
 * directly.
 */
export function QuickConnect({
  visible,
  start,
  onClose,
}: {
  visible: boolean;
  /** Fills the form, from a link. */
  start?: SessionLink;
  onClose: () => void;
}) {
  const { navigateToSessions } = useTerminalSessions();
  const [ip, setIp] = useState("");
  const [port, setPort] = useState("22");
  const [username, setUsername] = useState("");
  const [authType, setAuthType] = useState<AuthType>("password");
  const [password, setPassword] = useState("");
  const [key, setKey] = useState("");
  const [save, setSave] = useState(false);
  const repos = useRepositories();

  useEffect(() => {
    if (!visible || !start) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIp(start.address);
    setPort(String(start.port ?? 22));
    setUsername(start.username);
    // A login typed for another host must not go to this one.
    setPassword("");
    setKey("");
    setSave(false);
  }, [visible, start]);

  // Start from the user's defaults, like a new host.
  useEffect(() => {
    if (!visible || !repos.hostDefaults) return;
    let cancelled = false;
    repos.hostDefaults
      .index()
      .then((index) => {
        if (cancelled) return;
        const found = formDefaults(index, "");
        if (found.username) setUsername((u) => u || found.username!);
        if (found.port && !start)
          setPort((p) => (p === "22" ? String(found.port) : p));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [visible, start, repos]);

  // user@host:port typed or pasted into the address splits into the fields.
  const changeAddress = (value: string) => {
    const target = parseTarget(value);
    if (target && (target.user || target.port)) {
      setIp(target.host);
      if (target.user) setUsername(target.user);
      if (target.port) setPort(String(target.port));
      return;
    }
    setIp(value);
  };

  const reset = () => {
    setSave(false);
    setIp("");
    setPort("22");
    setUsername("");
    setAuthType("password");
    setPassword("");
    setKey("");
  };

  const connect = () => {
    if (!ip.trim() || !username.trim()) {
      toast.error(t("hosts.quickConnect.hostAndUsernameAreRequired"));
      return;
    }
    const transient: SSHHost = {
      id: -Date.now(), // negative = unsaved/transient
      name: `${username.trim()}@${ip.trim()}`,
      ip: ip.trim(),
      port: parseInt(port, 10) || 22,
      username: username.trim(),
      folder: "",
      tags: [],
      pin: false,
      authType,
      password: authType === "password" ? password : undefined,
      key: authType === "key" ? key : undefined,
      enableTerminal: true,
      enableTunnel: false,
      enableFileManager: false,
      defaultPath: "/",
      tunnelConnections: [],
      createdAt: "",
      updatedAt: "",
    };
    if (save) {
      repos.hosts
        .create({
          name: targetName({ user: transient.username, host: transient.ip }),
          ip: transient.ip,
          port: transient.port,
          username: transient.username,
          authType,
          password: transient.password,
          key: transient.key as never,
          enableTerminal: true,
          enableFileManager: true,
          enableSsh: true,
        })
        .then(() => toast.success(t("hosts.quickConnect.hostSaved")))
        .catch((e) =>
          toast.error(
            toUserMessage(e, t("hosts.quickConnect.couldNotSaveTheHost")),
          ),
        );
    }
    onClose();
    reset();
    navigateToSessions(transient, features.defaultSessionType());
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={t("hosts.quickConnect.quickConnect")}
      description={t("hosts.quickConnect.connectToAHostWithout")}
      scroll
      footer={
        <>
          <Button variant="normal" onPress={onClose}>
            {t("hosts.quickConnect.cancel")}
          </Button>
          <Button onPress={connect}>{t("hosts.quickConnect.connect")}</Button>
        </>
      }
    >
      <SheetBody>
        <FieldRow>
          <View className="flex-1">
            <Field label={t("hosts.quickConnect.hostIp")}>
              <Input
                value={ip}
                onChangeText={changeAddress}
                autoCapitalize="none"
                autoCorrect={false}
                placeholder="user@192.168.1.10:22"
              />
            </Field>
          </View>
          <View className="w-short-field">
            <Field label={t("hosts.quickConnect.port")}>
              <Input
                value={port}
                onChangeText={(v) => setPort(digits(v))}
                keyboardType="number-pad"
              />
            </Field>
          </View>
        </FieldRow>

        <Field label={t("hosts.quickConnect.username")}>
          <Input
            value={username}
            onChangeText={setUsername}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="root"
          />
        </Field>

        <Segmented<AuthType>
          value={authType}
          onChange={setAuthType}
          options={[
            { value: "password", label: t("hosts.quickConnect.password") },
            { value: "key", label: t("hosts.quickConnect.key") },
          ]}
        />

        {authType === "password" ? (
          <Field label={t("hosts.quickConnect.password")}>
            <PasswordInput
              value={password}
              onChangeText={setPassword}
              autoCapitalize="none"
            />
          </Field>
        ) : (
          <Field label={t("hosts.quickConnect.privateKey")}>
            <Input
              value={key}
              onChangeText={setKey}
              multiline
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="-----BEGIN OPENSSH PRIVATE KEY-----"
            />
          </Field>
        )}

        <SettingRow
          label={t("hosts.quickConnect.saveToMyHosts")}
          description={t("hosts.quickConnect.keepThisHostAfterConnecting")}
          last
        >
          <Switch
            checked={save}
            onChange={setSave}
            accessibilityLabel={t("hosts.quickConnect.saveToMyHosts")}
          />
        </SettingRow>
      </SheetBody>
    </Sheet>
  );
}
