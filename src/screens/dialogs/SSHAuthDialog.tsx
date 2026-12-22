import { useState, useEffect, useCallback } from "react";
import { View } from "react-native";
import {
  Button,
  Field,
  Input,
  Notice,
  PasswordInput,
  Segmented,
  Sheet,
  SheetBody,
} from "@/ui";
import { SIZES } from "@/constants/tokens";
import { t } from "@/i18n";

interface SSHAuthDialogProps {
  visible: boolean;
  onSubmit: (credentials: {
    password?: string;
    sshKey?: string;
    keyPassword?: string;
  }) => void;
  onCancel: () => void;
  hostInfo: {
    name?: string;
    ip: string;
    port: number;
    username: string;
  };
  reason: "no_keyboard" | "auth_failed" | "timeout";
}

export function SSHAuthDialog({
  visible,
  onSubmit,
  onCancel,
  hostInfo,
  reason,
}: SSHAuthDialogProps) {
  const [authMethod, setAuthMethod] = useState<"password" | "key">("password");
  const [password, setPassword] = useState("");
  const [sshKey, setSshKey] = useState("");
  const [keyPassword, setKeyPassword] = useState("");

  useEffect(() => {
    if (!visible) {
      setPassword("");
      setSshKey("");
      setKeyPassword("");
      setAuthMethod("password");
    }
  }, [visible]);

  const handleSubmit = useCallback(() => {
    if (authMethod === "password" && password.trim()) {
      onSubmit({ password });
    } else if (authMethod === "key" && sshKey.trim()) {
      onSubmit({ sshKey, keyPassword: keyPassword.trim() || undefined });
    }
  }, [authMethod, password, sshKey, keyPassword, onSubmit]);

  const isValid =
    authMethod === "password" ? !!password.trim() : !!sshKey.trim();

  const hostLabel = hostInfo.name
    ? `${hostInfo.name} | ${hostInfo.username}@${hostInfo.ip}:${hostInfo.port}`
    : `${hostInfo.username}@${hostInfo.ip}:${hostInfo.port}`;

  const reasonText =
    reason === "no_keyboard"
      ? t("dialogs.sSHAuthDialog.keyboardInteractiveAuthIsNot")
      : reason === "auth_failed"
        ? t("dialogs.sSHAuthDialog.authenticationFailedPleaseReEnter")
        : t("dialogs.sSHAuthDialog.connectionTimedOutPleaseTry");

  return (
    <Sheet
      scroll
      visible={visible}
      onClose={onCancel}
      title={t("dialogs.sSHAuthDialog.sshAuthenticationRequired")}
      description={hostLabel}
      footer={
        <View className="flex-row gap-2">
          <Button variant="normal" className="flex-1" onPress={onCancel}>
            {t("dialogs.sSHAuthDialog.cancel")}
          </Button>
          <Button className="flex-1" onPress={handleSubmit} disabled={!isValid}>
            {t("dialogs.sSHAuthDialog.connect")}
          </Button>
        </View>
      }
    >
      <Notice tone={reason === "no_keyboard" ? "warn" : "error"} lines={0}>
        {reasonText}
      </Notice>
      <SheetBody>
        <Segmented<"password" | "key">
          options={[
            { value: "password", label: t("dialogs.sSHAuthDialog.password") },
            { value: "key", label: t("dialogs.sSHAuthDialog.sshKey") },
          ]}
          value={authMethod}
          onChange={setAuthMethod}
        />

        {authMethod === "password" ? (
          <Field label={t("dialogs.sSHAuthDialog.password")}>
            <PasswordInput
              value={password}
              onChangeText={setPassword}
              autoComplete="off"
              autoFocus
              onSubmitEditing={handleSubmit}
            />
          </Field>
        ) : (
          <>
            <Field label={t("dialogs.sSHAuthDialog.sshKey")}>
              <Input
                value={sshKey}
                onChangeText={setSshKey}
                placeholder={t(
                  "dialogs.sSHAuthDialog.beginOpensshPrivateKeyPaste",
                )}
                multiline
                numberOfLines={5}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="off"
                autoFocus
                className="font-mono"
                style={{ minHeight: 2 * SIZES.touch }}
              />
            </Field>
            <Field label={t("dialogs.sSHAuthDialog.keyPassphraseOptional")}>
              <PasswordInput
                value={keyPassword}
                onChangeText={setKeyPassword}
                autoComplete="off"
                onSubmitEditing={handleSubmit}
              />
            </Field>
          </>
        )}
      </SheetBody>
    </Sheet>
  );
}
