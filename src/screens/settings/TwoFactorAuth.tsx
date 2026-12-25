import { useState, useEffect } from "react";
import { View, ScrollView, Image } from "react-native";
import { useRouter } from "expo-router";
import { CopyIcon } from "@/ui/icons";
import * as Clipboard from "expo-clipboard";
import {
  EmptyState,
  Button,
  Field,
  IconButton,
  Input,
  LoadingState,
  SectionCard,
  Sheet,
  SheetBody,
  StatusDot,
  Text,
  useBottomInset,
} from "@/ui";
import { toast } from "@/utils/toast";
import { apiOf, useActiveClient } from "@/core/accounts";
import { SettingsScreen } from "@/screens/settings/SettingsScreen";
import { t as tr } from "@/i18n";
import { toUserMessage } from "@/core/errors";

const QR_SIZE = 200;

type TotpPhase = "idle" | "setup" | "backup";

export default function TwoFactorAuth() {
  const client = useActiveClient();
  const router = useRouter();
  const bottom = useBottomInset();
  const pluginApi = client?.isPluginApi() ?? false;

  const [totpEnabled, setTotpEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  // Setup flow
  const [phase, setPhase] = useState<TotpPhase>("idle");
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [verifyCode, setVerifyCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [backupCodes, setBackupCodes] = useState<string[]>([]);

  // Disable flow
  const [disableDialog, setDisableDialog] = useState(false);
  const [disablePassword, setDisablePassword] = useState("");
  const [disableBusy, setDisableBusy] = useState(false);

  useEffect(() => {
    apiOf(client)
      .auth.getUserInfo()
      .then((u) => setTotpEnabled(!!u.totp_enabled))
      .catch(() => setFailed(true))
      .finally(() => setLoading(false));
  }, [client]);

  const startSetup = async () => {
    setBusy(true);
    try {
      const res = await apiOf(client).totp.setupTOTP();
      setQrCode(res.qr_code);
      setSecret(res.secret);
      setVerifyCode("");
      setPhase("setup");
    } catch (e: any) {
      toast.error(
        toUserMessage(e, tr("settings.twoFactorAuth.failedToStart2faSetup")),
      );
    } finally {
      setBusy(false);
    }
  };

  const confirmEnable = async () => {
    if (verifyCode.trim().length < 6) return;
    setBusy(true);
    try {
      const res = await apiOf(client).totp.enableTOTP(verifyCode.trim());
      setBackupCodes(res.backup_codes ?? []);
      setTotpEnabled(true);
      setPhase("backup");
      toast.success(
        tr("settings.twoFactorAuth.twoFactorAuthenticationEnabled"),
      );
    } catch (e: any) {
      toast.error(
        toUserMessage(e, tr("settings.twoFactorAuth.invalidCodeTryAgain")),
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDisable = async () => {
    setDisableBusy(true);
    try {
      await apiOf(client).totp.disableTOTP(disablePassword.trim() || undefined);
      setTotpEnabled(false);
      setDisableDialog(false);
      setDisablePassword("");
      toast.success(
        tr("settings.twoFactorAuth.twoFactorAuthenticationDisabled"),
      );
    } catch (e: any) {
      toast.error(
        toUserMessage(e, tr("settings.twoFactorAuth.failedToDisable2fa")),
      );
    } finally {
      setDisableBusy(false);
    }
  };

  const fetchBackupCodes = async () => {
    setBusy(true);
    try {
      const res = await apiOf(client).totp.getTOTPBackupCodes();
      setBackupCodes(res.backup_codes ?? []);
      setPhase("backup");
    } catch (e: any) {
      toast.error(
        toUserMessage(e, tr("settings.twoFactorAuth.failedToFetchBackupCodes")),
      );
    } finally {
      setBusy(false);
    }
  };

  const copySecret = async () => {
    if (!secret) return;
    await Clipboard.setStringAsync(secret);
    toast.success(tr("settings.twoFactorAuth.secretCopied"));
  };

  const copyBackupCodes = async () => {
    await Clipboard.setStringAsync(backupCodes.join("\n"));
    toast.success(tr("settings.twoFactorAuth.backupCodesCopied"));
  };

  return (
    <SettingsScreen
      title={tr("settings.twoFactorAuth.twoFactorAuthentication")}
      onBack={() => router.back()}
      keyboardAvoiding
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: bottom }}
        contentContainerClassName="gap-3 p-3"
      >
        {loading ? (
          <LoadingState />
        ) : failed ? (
          <EmptyState title={tr("settings.twoFactorAuth.couldNotLoad")} />
        ) : phase === "setup" ? (
          <SectionCard
            title={tr("settings.twoFactorAuth.enable2fa")}
            hint={tr("settings.twoFactorAuth.scanThisQrCodeWith")}
            bodyClassName="gap-3 p-3"
          >
            {qrCode ? (
              <View className="items-center">
                <Image
                  source={{ uri: qrCode }}
                  style={{ width: QR_SIZE, height: QR_SIZE }}
                  resizeMode="contain"
                />
              </View>
            ) : null}
            {secret ? (
              <View className="flex-row items-center gap-2">
                <Text
                  selectable
                  className="min-w-0 flex-1 font-mono text-small text-fg-dim"
                >
                  {secret}
                </Text>
                <IconButton
                  icon={CopyIcon}
                  label={tr("settings.twoFactorAuth.copySecret")}
                  onPress={copySecret}
                />
              </View>
            ) : null}
            <Field label={tr("settings.twoFactorAuth.code")}>
              <Input
                value={verifyCode}
                onChangeText={(t) =>
                  setVerifyCode(t.replace(/\D/g, "").slice(0, 6))
                }
                placeholder="000000"
                keyboardType="number-pad"
                maxLength={6}
                autoFocus
              />
            </Field>
            <View className="flex-row flex-wrap gap-2">
              <Button
                onPress={confirmEnable}
                loading={busy}
                disabled={verifyCode.trim().length < 6}
              >
                {tr("settings.twoFactorAuth.verifyAmpEnable")}
              </Button>
              <Button variant="ghost" onPress={() => setPhase("idle")}>
                {tr("settings.twoFactorAuth.cancel")}
              </Button>
            </View>
          </SectionCard>
        ) : phase === "backup" ? (
          <SectionCard
            title={tr("settings.twoFactorAuth.saveYourBackupCodes")}
            hint={tr("settings.twoFactorAuth.storeTheseSomewhereSafeEach")}
            bodyClassName="gap-3 p-3"
          >
            <View>
              {backupCodes.map((code) => (
                <Text
                  key={code}
                  selectable
                  className="font-mono text-normal text-fg"
                >
                  {code}
                </Text>
              ))}
            </View>
            <View className="flex-row flex-wrap gap-2">
              <Button onPress={() => setPhase("idle")}>
                {tr("settings.twoFactorAuth.done")}
              </Button>
              <Button variant="normal" onPress={copyBackupCodes}>
                {tr("settings.twoFactorAuth.copyAllCodes")}
              </Button>
            </View>
          </SectionCard>
        ) : (
          <SectionCard bodyClassName="gap-3 p-3">
            <View className="flex-row items-center gap-2">
              <StatusDot tone={totpEnabled ? "ok" : "off"} />
              <Text weight="strong" className="text-normal text-fg">
                {totpEnabled
                  ? tr("settings.twoFactorAuth.n2faIsEnabled")
                  : tr("settings.twoFactorAuth.n2faIsNotEnabled")}
              </Text>
            </View>
            <Text className="text-small text-fg-dim">
              {totpEnabled
                ? tr("settings.twoFactorAuth.yourAccountIsProtectedWith")
                : tr("settings.twoFactorAuth.addAnExtraLayerOf")}
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {totpEnabled ? (
                <>
                  {/* 2.9+ servers only regenerate codes, they can't show old ones */}
                  {!pluginApi && (
                    <Button
                      variant="normal"
                      onPress={fetchBackupCodes}
                      loading={busy}
                    >
                      {tr("settings.twoFactorAuth.viewBackupCodes")}
                    </Button>
                  )}
                  <Button
                    variant="danger"
                    onPress={() => setDisableDialog(true)}
                  >
                    {tr("settings.twoFactorAuth.disable2fa")}
                  </Button>
                </>
              ) : (
                <Button onPress={startSetup} loading={busy}>
                  {tr("settings.twoFactorAuth.enable2fa")}
                </Button>
              )}
            </View>
          </SectionCard>
        )}
      </ScrollView>

      <Sheet
        scroll
        visible={disableDialog}
        onClose={() => {
          setDisableDialog(false);
          setDisablePassword("");
        }}
        tone="destructive"
        title={tr("settings.twoFactorAuth.disableTwoFactorAuthentication")}
        description={
          pluginApi
            ? tr("settings.twoFactorAuth.enterACodeFromYour")
            : tr("settings.twoFactorAuth.enterYourPasswordToConfirm")
        }
        footer={
          <View className="flex-row gap-2">
            <Button
              variant="normal"
              className="flex-1"
              onPress={() => {
                setDisableDialog(false);
                setDisablePassword("");
              }}
            >
              {tr("settings.twoFactorAuth.cancel")}
            </Button>
            <Button
              variant="danger"
              className="flex-1"
              onPress={handleDisable}
              loading={disableBusy}
            >
              {tr("settings.twoFactorAuth.disable")}
            </Button>
          </View>
        }
      >
        <SheetBody>
          <Input
            value={disablePassword}
            onChangeText={setDisablePassword}
            placeholder={
              pluginApi ? "000000" : tr("settings.twoFactorAuth.yourPassword")
            }
            secureTextEntry={!pluginApi}
            keyboardType={pluginApi ? "number-pad" : "default"}
            autoCapitalize="none"
            autoFocus
          />
        </SheetBody>
      </Sheet>
    </SettingsScreen>
  );
}
