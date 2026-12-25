import { useState } from "react";
import { View } from "react-native";
import {
  PasskeyFillIcon,
  GitMergeIcon,
  ServerIcon,
  ShieldXIcon,
  SlidersIcon,
  DeviceMobileIcon,
} from "@/ui/icons";
import { Button, Field, Input, List, ListRow, Text } from "@/ui";
import { useThemeColor } from "@/contexts/ThemeContext";
import type { AccountClient } from "@/core/api/AccountClient";
import {
  typedFactor,
  verifySecondFactor,
  type LoginResult,
  type SecondFactorStep as Step,
} from "@/core/accounts/link/login";
import { describeCounts, type OwnDataCounts } from "@/core/sync";
import { toast } from "@/utils/toast";
import { StepBody, TextLink } from "./AccountSteps";
import { deviceWord } from "@/utils/device-word";
import { t } from "@/i18n";
import { toUserMessage } from "@/core/errors";

export function AddressStep({
  address,
  onAddress,
  busy,
  error,
  onContinue,
  onProxy,
}: {
  address: string;
  onAddress: (v: string) => void;
  busy: boolean;
  /** Why the last try failed, said plainly. */
  error: string | null;
  onContinue: () => void;
  onProxy: () => void;
}) {
  const muted = useThemeColor()("fg-dim");
  return (
    <View className="w-full gap-4">
      <StepBody>
        <Field
          label={t("link.smallSteps.serverAddress")}
          error={error}
          hint={t("link.smallSteps.likeTermixExampleComOr")}
        >
          <Input
            testID="link-address"
            value={address}
            onChangeText={onAddress}
            placeholder="termix.example.com"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="url"
            keyboardType="url"
            textContentType="URL"
            importantForAutofill="yes"
            editable={!busy}
            leading={<ServerIcon color={muted} />}
            onSubmitEditing={onContinue}
            returnKeyType="go"
          />
        </Field>
        <Button loading={busy} onPress={onContinue}>
          {busy ? t("link.smallSteps.checking") : t("link.smallSteps.continue")}
        </Button>
        <Button
          variant="ghost"
          onPress={onProxy}
          disabled={busy}
          icon={<SlidersIcon />}
        >
          {t("link.smallSteps.proxyAndClientCertificate")}
        </Button>
      </StepBody>
      <View className="flex-row gap-2">
        <ShieldXIcon color={muted} />
        <Text className="flex-1 text-small text-fg-dim">
          {t("link.smallSteps.aServerWithASelf", { deviceWord })}
        </Text>
      </View>
    </View>
  );
}

export function SecondFactorStep({
  client,
  step,
  onResult,
  onBrowser,
  onBack,
}: {
  client: AccountClient;
  step: Step;
  onResult: (result: LoginResult) => void;
  onBrowser: () => void;
  onBack: () => void;
}) {
  const factor = typedFactor(step);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!factor) return;
    if (!code.trim()) {
      toast.error(t("link.smallSteps.enterTheCode"));
      return;
    }
    setBusy(true);
    try {
      onResult(await verifySecondFactor(client, step, factor, code));
    } catch (e) {
      toast.error(toUserMessage(e, t("link.smallSteps.thatCodeDidnTWork")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <StepBody>
      {factor ? (
        <>
          <Field
            label={t("link.smallSteps.code")}
            hint={t("link.smallSteps.the6DigitCodeFrom")}
          >
            <Input
              value={code}
              onChangeText={setCode}
              placeholder="123456"
              keyboardType="number-pad"
              autoComplete="one-time-code"
              textContentType="oneTimeCode"
              importantForAutofill="yes"
              autoFocus
              editable={!busy}
              onSubmitEditing={submit}
              returnKeyType="go"
            />
          </Field>
          <Button loading={busy} onPress={submit}>
            {t("link.smallSteps.checkCode")}
          </Button>
        </>
      ) : (
        <Text className="text-normal text-fg-dim">
          {t("link.smallSteps.thisAccountAsksForA")}
        </Text>
      )}
      {step.factors.some((f) => f !== "totp") ? (
        <Button
          variant={factor ? "ghost" : "primary"}
          onPress={onBrowser}
          icon={<PasskeyFillIcon />}
        >
          {t("link.smallSteps.useASecurityKeyIn")}
        </Button>
      ) : null}
      <TextLink label={t("link.smallSteps.backToSignIn")} onPress={onBack} />
    </StepBody>
  );
}

export function MergeStep({
  counts,
  serverName,
  onChoose,
}: {
  counts: OwnDataCounts | null;
  serverName: string;
  onChoose: (merge: boolean) => void;
}) {
  const color = useThemeColor();
  const what = counts
    ? describeCounts(counts)
    : t("link.smallSteps.hostsCredentialsOrSnippets");
  return (
    <View className="w-full gap-4">
      <View className="gap-1">
        <Text weight="strong" className="text-large">
          {t("link.smallSteps.bringThisAposSHosts", { deviceWord })}
        </Text>
        <Text className="text-normal text-fg-dim">
          {t("link.smallSteps.thisHasTheyStayOn", { deviceWord, what })}
        </Text>
      </View>
      <List>
        <ListRow
          icon={<GitMergeIcon color={color("fg-dim")} />}
          title={t("link.smallSteps.merge")}
          meta={
            <Text className="text-small text-fg-dim">
              {t("link.smallSteps.copyThemToTooSo", { serverName })}
            </Text>
          }
          onPress={() => onChoose(true)}
        />
        <ListRow
          icon={<DeviceMobileIcon color={color("fg-dim")} />}
          title={t("link.smallSteps.replace")}
          meta={
            <Text className="text-small text-fg-dim">
              {t("link.smallSteps.useOnlyWhatIsOn", { serverName })}
            </Text>
          }
          onPress={() => onChoose(false)}
        />
      </List>
    </View>
  );
}
