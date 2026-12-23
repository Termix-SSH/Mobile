import { useState } from "react";
import { View } from "react-native";
import { Button, Field, Input, PasswordInput, Text } from "@/ui";
import type { AccountClient } from "@/core/api/AccountClient";
import { toast } from "@/utils/toast";
import { t } from "@/i18n";

export function errorText(e: any, fallback: string): string {
  return e?.response?.data?.error || e?.message || fallback;
}

export const PASSWORD = {
  placeholder: "Password",
  importantForAutofill: "yes",
  returnKeyType: "go",
  autoComplete: "current-password",
  textContentType: "password",
} as const;

const NEW_PASSWORD = {
  ...PASSWORD,
  autoComplete: "new-password",
  textContentType: "newPassword",
} as const;

/** Checks a new password against the server's own minimum. */
async function isTooShort(
  client: AccountClient,
  password: string,
): Promise<boolean> {
  const min = await client.api.auth.getMinPasswordLength();
  if (password.length >= min) return false;
  toast.error(t("link.accountSteps.passwordTooShort", { min }));
  return true;
}

export function StepBody({ children }: { children: React.ReactNode }) {
  return <View className="w-full gap-3">{children}</View>;
}

export function TextLink({
  label,
  onPress,
  tone = "muted",
}: {
  label: string;
  onPress: () => void;
  tone?: "muted" | "brand";
}) {
  return (
    <Button variant={tone === "brand" ? "link" : "ghost"} onPress={onPress}>
      {label}
    </Button>
  );
}

export function SignupStep({
  client,
  firstUser,
  onSignedIn,
  onBack,
}: {
  client: AccountClient;
  firstUser: boolean;
  onSignedIn: () => void;
  onBack: () => void;
}) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!username.trim() || !password) {
      toast.error(t("link.accountSteps.enterAUsernameAndPassword"));
      return;
    }
    if (password !== confirm) {
      toast.error(t("link.accountSteps.thePasswordsDonTMatch"));
      return;
    }
    setBusy(true);
    try {
      if (await isTooShort(client, password)) return;
      await client.api.auth.registerUser(username.trim(), password);
      await client.api.auth.loginUser(username.trim(), password);
      onSignedIn();
    } catch (e) {
      toast.error(errorText(e, t("link.accountSteps.couldNotMakeTheAccount")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <StepBody>
      <View>
        <Text weight="strong" className="text-large">
          {firstUser
            ? t("link.accountSteps.makeTheAdminAccount")
            : t("link.accountSteps.makeAnAccount")}
        </Text>
        <Text className="text-normal text-fg-dim">
          {firstUser
            ? t("link.accountSteps.thisIsTheFirstAccount")
            : t("link.accountSteps.pickAUsernameAndPassword")}
        </Text>
      </View>
      <Field label={t("link.accountSteps.username")}>
        <Input
          value={username}
          onChangeText={setUsername}
          placeholder="username"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username-new"
          textContentType="username"
          importantForAutofill="yes"
          editable={!busy}
        />
      </Field>
      <Field label={t("link.accountSteps.password")}>
        <PasswordInput
          value={password}
          onChangeText={setPassword}
          editable={!busy}
          {...NEW_PASSWORD}
        />
      </Field>
      <Field label={t("link.accountSteps.passwordAgain")}>
        <PasswordInput
          value={confirm}
          onChangeText={setConfirm}
          editable={!busy}
          onSubmitEditing={submit}
          {...NEW_PASSWORD}
        />
      </Field>
      <Button loading={busy} onPress={submit}>
        {t("link.accountSteps.makeAccount")}
      </Button>
      <TextLink
        label={
          firstUser
            ? t("link.accountSteps.back")
            : t("link.accountSteps.haveAnAccountSignIn")
        }
        onPress={onBack}
      />
    </StepBody>
  );
}

export function ResetStep({
  client,
  onDone,
}: {
  client: AccountClient;
  onDone: () => void;
}) {
  const [phase, setPhase] = useState<"request" | "code" | "password">(
    "request",
  );
  const [username, setUsername] = useState("");
  const [code, setCode] = useState("");
  const [tempToken, setTempToken] = useState("");
  const [byEmail, setByEmail] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const run = async (work: () => Promise<void>, fallback: string) => {
    setBusy(true);
    try {
      await work();
    } catch (e) {
      toast.error(errorText(e, fallback));
    } finally {
      setBusy(false);
    }
  };

  const request = () =>
    username.trim()
      ? run(async () => {
          const res = await client.api.auth.initiatePasswordReset(
            username.trim(),
          );
          setByEmail(!!res?.byEmail);
          if (!res?.byEmail) {
            toast.success(t("link.accountSteps.resetCodeMadeItIs"));
          }
          setPhase("code");
        }, t("link.accountSteps.couldNotStartTheReset"))
      : toast.error(t("link.accountSteps.enterYourUsername"));

  const verify = () =>
    code.trim()
      ? run(async () => {
          const res = await client.api.auth.verifyPasswordResetCode(
            username.trim(),
            code.trim(),
          );
          setTempToken(res?.tempToken || "");
          setPhase("password");
        }, t("link.accountSteps.thatCodeDidnTWork"))
      : toast.error(t("link.accountSteps.enterTheResetCode"));

  const save = () =>
    run(async () => {
      if (await isTooShort(client, password)) return;
      await client.api.auth.completePasswordReset(
        username.trim(),
        tempToken,
        password,
      );
      toast.success(t("link.accountSteps.passwordChangedSignInWith"));
      onDone();
    }, t("link.accountSteps.couldNotChangeThePassword"));

  return (
    <StepBody>
      <Text weight="strong" className="text-large">
        {t("link.accountSteps.resetPassword")}
      </Text>
      {phase === "request" ? (
        <>
          <Text className="text-normal text-fg-dim">
            {t("link.accountSteps.enterYourUsernameTheServer")}
          </Text>
          <Field label={t("link.accountSteps.username")}>
            <Input
              value={username}
              onChangeText={setUsername}
              placeholder="username"
              autoCapitalize="none"
              autoCorrect={false}
              editable={!busy}
              onSubmitEditing={request}
            />
          </Field>
          <Button loading={busy} onPress={request}>
            {t("link.accountSteps.sendResetCode")}
          </Button>
        </>
      ) : phase === "code" ? (
        <>
          <Text className="text-normal text-fg-dim">
            {byEmail
              ? t("link.accountSteps.enterTheMailedCode")
              : t("link.accountSteps.enterThe6DigitCode")}
          </Text>
          <Field label={t("link.accountSteps.resetCode")}>
            <Input
              value={code}
              onChangeText={setCode}
              placeholder="123456"
              keyboardType="number-pad"
              editable={!busy}
              onSubmitEditing={verify}
            />
          </Field>
          <Button loading={busy} onPress={verify}>
            {t("link.accountSteps.checkCode")}
          </Button>
        </>
      ) : (
        <>
          <Field label={t("link.accountSteps.newPassword")}>
            <PasswordInput
              value={password}
              onChangeText={setPassword}
              editable={!busy}
              onSubmitEditing={save}
              {...NEW_PASSWORD}
            />
          </Field>
          <Button loading={busy} onPress={save}>
            {t("link.accountSteps.saveNewPassword")}
          </Button>
        </>
      )}
      <TextLink label={t("link.accountSteps.backToSignIn")} onPress={onDone} />
    </StepBody>
  );
}
