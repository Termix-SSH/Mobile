import { useState, useCallback } from "react";
import { View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { CopyIcon, CheckIcon } from "@/ui/icons";
import { Button, Card, Label, Notice, Sheet, SheetBody, Text } from "@/ui";
import type { HostKeyData } from "@/core/transport/types";
import { t } from "@/i18n";

interface HostKeyVerificationDialogProps {
  visible: boolean;
  scenario: "new" | "changed";
  data: HostKeyData | null;
  onAccept: () => void;
  onReject: () => void;
}

// The server sends the key as hex; the phone sends SHA256:... like OpenSSH prints.
export const formatFingerprint = (fp: string) =>
  fp.startsWith("SHA256:") ? fp : (fp.match(/.{1,2}/g)?.join(":") ?? fp);

function FingerprintRow({
  label,
  algorithm,
  fingerprint,
  keyType,
}: {
  label: string;
  algorithm: string;
  fingerprint: string;
  keyType: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(async () => {
    try {
      await Clipboard.setStringAsync(formatFingerprint(fingerprint));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  }, [fingerprint]);

  return (
    <View className="gap-1">
      <Label>{label}</Label>
      <Card className="gap-2 p-3">
        <View className="flex-row items-center gap-2">
          <Text className="min-w-0 flex-1 text-small text-fg-dim">
            {algorithm.toUpperCase()} ({keyType})
          </Text>
          <Button
            variant="normal"
            size="sm"
            onPress={handleCopy}
            icon={copied ? <CheckIcon /> : <CopyIcon />}
          >
            {copied
              ? t("dialogs.hostKeyVerificationDialog.copied")
              : t("dialogs.hostKeyVerificationDialog.copy")}
          </Button>
        </View>
        <Text className="font-mono text-normal text-fg" selectable>
          {formatFingerprint(fingerprint)}
        </Text>
      </Card>
    </View>
  );
}

export function HostKeyVerificationDialog({
  visible,
  scenario,
  data,
  onAccept,
  onReject,
}: HostKeyVerificationDialogProps) {
  const isChanged = scenario === "changed";
  const hostLabel = data ? `${data.hostname ?? data.ip}:${data.port}` : "";

  return (
    <Sheet
      visible={visible}
      onClose={onReject}
      scroll
      tone={isChanged ? "destructive" : "default"}
      title={
        isChanged
          ? t("dialogs.hostKeyVerificationDialog.hostKeyChanged")
          : t("dialogs.hostKeyVerificationDialog.verifyHostKey")
      }
      description={hostLabel}
      footer={
        <View className="flex-row gap-2">
          <Button variant="normal" className="flex-1" onPress={onReject}>
            {t("dialogs.hostKeyVerificationDialog.cancel")}
          </Button>
          <Button
            variant={isChanged ? "danger" : "primary"}
            className="flex-1"
            onPress={onAccept}
          >
            {isChanged
              ? t("dialogs.hostKeyVerificationDialog.acceptNewKey")
              : t("dialogs.hostKeyVerificationDialog.connectAndTrust")}
          </Button>
        </View>
      }
    >
      <Notice tone={isChanged ? "error" : "warn"} lines={0}>
        {isChanged
          ? t("dialogs.hostKeyVerificationDialog.theHostSSshKey")
          : t("dialogs.hostKeyVerificationDialog.youAreConnectingToThis")}
      </Notice>
      <SheetBody>
        {data && isChanged && data.oldFingerprint ? (
          <>
            <FingerprintRow
              label={t("dialogs.hostKeyVerificationDialog.previousKey")}
              algorithm={data.algorithm}
              fingerprint={data.oldFingerprint}
              keyType={data.oldKeyType ?? data.keyType}
            />
            <FingerprintRow
              label={t("dialogs.hostKeyVerificationDialog.newFingerprint")}
              algorithm={data.algorithm}
              fingerprint={data.fingerprint}
              keyType={data.keyType}
            />
          </>
        ) : data ? (
          <FingerprintRow
            label={t("dialogs.hostKeyVerificationDialog.hostFingerprint")}
            algorithm={data.algorithm}
            fingerprint={data.fingerprint}
            keyType={data.keyType}
          />
        ) : null}
      </SheetBody>
    </Sheet>
  );
}
