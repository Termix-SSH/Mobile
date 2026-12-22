import { useState, useEffect, useCallback } from "react";
import { View } from "react-native";
import { Button, Field, PasswordInput, Sheet, SheetBody, Text } from "@/ui";
import { t } from "@/i18n";

interface PassphraseDialogProps {
  visible: boolean;
  onSubmit: (passphrase: string) => void;
  onCancel: () => void;
  hostInfo: {
    name?: string;
    ip: string;
    port: number;
    username: string;
  };
}

export function PassphraseDialog({
  visible,
  onSubmit,
  onCancel,
  hostInfo,
}: PassphraseDialogProps) {
  const [passphrase, setPassphrase] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!visible) {
      setPassphrase("");
      setBusy(false);
    }
  }, [visible]);

  const handleSubmit = useCallback(() => {
    if (!passphrase.trim()) return;
    setBusy(true);
    try {
      onSubmit(passphrase);
    } finally {
      setBusy(false);
    }
  }, [passphrase, onSubmit]);

  const hostLabel = hostInfo.name
    ? `${hostInfo.name} | ${hostInfo.username}@${hostInfo.ip}:${hostInfo.port}`
    : `${hostInfo.username}@${hostInfo.ip}:${hostInfo.port}`;

  return (
    <Sheet
      scroll
      visible={visible}
      onClose={onCancel}
      title={t("dialogs.passphraseDialog.passphraseRequired")}
      description={t("dialogs.passphraseDialog.enterThePassphraseForYour")}
      footer={
        <View className="flex-row gap-2">
          <Button variant="normal" className="flex-1" onPress={onCancel}>
            {t("dialogs.passphraseDialog.cancel")}
          </Button>
          <Button
            className="flex-1"
            onPress={handleSubmit}
            loading={busy}
            disabled={!passphrase.trim()}
          >
            {t("dialogs.passphraseDialog.connect")}
          </Button>
        </View>
      }
    >
      <SheetBody>
        <Text className="font-mono text-small text-fg-dim">{hostLabel}</Text>
        <Field label={t("dialogs.passphraseDialog.keyPassphrase")}>
          <PasswordInput
            value={passphrase}
            onChangeText={setPassphrase}
            autoComplete="off"
            autoFocus
            onSubmitEditing={handleSubmit}
          />
        </Field>
      </SheetBody>
    </Sheet>
  );
}
