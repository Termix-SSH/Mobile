import { useEffect, useMemo, useRef, useState } from "react";
import { View } from "react-native";
import { PasskeyFillIcon, GlobeIcon } from "@/ui/icons";
import { Button, Field, Input, PasswordInput, Tabs, Text } from "@/ui";
import type { AccountClient } from "@/core/api/AccountClient";
import {
  signInWithForm,
  signInWithPassword,
  type LoginResult,
} from "@/core/accounts/link/login";
import type { ServerSignIn, SignInOption } from "@/core/accounts/link/methods";
import {
  biometricName,
  clearSavedLogin,
  hasSavedLogin,
  readSavedLogin,
  type SavedLogin,
} from "@/core/accounts/saved-login";
import { toast } from "@/utils/toast";
import { PASSWORD, StepBody, TextLink } from "./AccountSteps";
import { t } from "@/i18n";
import { toUserMessage } from "@/core/errors";

type FormOption = Extract<SignInOption, { kind: "password" | "form" }>;
type RedirectOption = Extract<SignInOption, { kind: "redirect" }>;

const formKey = (o: FormOption) =>
  o.kind === "password" ? "password" : `${o.methodId}:${o.instanceId ?? ""}`;

/** The typed forms first, then one button per provider, then the browser. */
export function splitOptions(options: SignInOption[]) {
  return {
    forms: options.filter(
      (o): o is FormOption => o.kind === "password" || o.kind === "form",
    ),
    redirects: options.filter(
      (o): o is RedirectOption => o.kind === "redirect",
    ),
    browser: options.some((o) => o.kind === "browser"),
    passkey: options.some((o) => o.kind === "browser" && o.passkey),
  };
}

export function SignInStep({
  client,
  signIn,
  onResult,
  onRedirect,
  onBrowser,
  onSignup,
  onReset,
}: {
  client: AccountClient;
  signIn: ServerSignIn;
  /** `login` is set after a password sign in, to offer saving it. */
  onResult: (result: LoginResult, login?: SavedLogin) => void;
  onRedirect: (option: RedirectOption) => void;
  onBrowser: () => void;
  onSignup: () => void;
  onReset: () => void;
}) {
  const { forms, redirects, browser, passkey } = useMemo(
    () => splitOptions(signIn.options),
    [signIn.options],
  );
  const [formId, setFormId] = useState(forms[0] ? formKey(forms[0]) : "");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const autoStarted = useRef(false);
  const form = forms.find((f) => formKey(f) === formId) ?? forms[0];
  // A password kept behind Face ID or a fingerprint for this server.
  const [saved, setSaved] = useState<string | null>(null);

  useEffect(() => {
    if (!forms.some((f) => f.kind === "password")) return;
    let live = true;
    void (async () => {
      try {
        if (!(await hasSavedLogin(client))) return;
        const name = await biometricName();
        if (live) setSaved(name);
      } catch {
        // No saved login.
      }
    })();
    return () => {
      live = false;
    };
  }, [client, forms]);

  const signInSaved = async () => {
    const login = await readSavedLogin(client);
    if (!login) {
      if (!(await hasSavedLogin(client))) setSaved(null);
      return;
    }
    setBusy(true);
    try {
      onResult(
        await signInWithPassword(client, login.username, login.password),
      );
    } catch (e: any) {
      const status = e?.status ?? e?.response?.status;
      if (status === 401 || status === 403) {
        await clearSavedLogin(client);
        setSaved(null);
        toast.error(
          t("link.signInStep.theSavedLoginNoLonger"),
          t("link.signInStep.signInWithYourPassword"),
        );
      } else {
        toast.error(toUserMessage(e, t("link.signInStep.signInFailed")));
      }
    } finally {
      setBusy(false);
    }
  };

  // An admin can make one provider start on its own, like the web login.
  useEffect(() => {
    const auto = redirects.find((r) => r.autoStart);
    if (auto && !autoStarted.current && forms.length === 0) {
      autoStarted.current = true;
      onRedirect(auto);
    }
  }, [redirects, forms.length, onRedirect]);

  const submit = async () => {
    if (!form) return;
    if (!username.trim() || !password) {
      toast.error(t("link.signInStep.enterYourUsernameAndPassword"));
      return;
    }
    setBusy(true);
    try {
      const result =
        form.kind === "password"
          ? await signInWithPassword(client, username, password)
          : await signInWithForm(client, form, username, password);
      onResult(
        result,
        form.kind === "password"
          ? { username: username.trim(), password }
          : undefined,
      );
    } catch (e: any) {
      if (e?.code === "PROXY_AUTH_GATE") {
        toast.error(
          t("link.signInStep.thisServerIsBehindA"),
          t("link.signInStep.openingItsSignInPage"),
        );
        onBrowser();
        return;
      }
      toast.error(toUserMessage(e, t("link.signInStep.signInFailed")));
    } finally {
      setBusy(false);
    }
  };

  const nothing = forms.length === 0 && redirects.length === 0;
  return (
    <View className="w-full gap-4">
      {saved ? (
        <Button
          loading={busy}
          onPress={() => void signInSaved()}
          icon={<PasskeyFillIcon />}
        >
          {t("link.signInStep.signInWith", { saved })}
        </Button>
      ) : null}
      {form ? (
        <StepBody>
          {forms.length > 1 ? (
            <Field label={t("link.signInStep.signInWith2")}>
              <Tabs<string>
                value={formKey(form)}
                onChange={setFormId}
                fill={false}
                options={forms.map((f) => ({
                  id: formKey(f),
                  label:
                    f.kind === "password"
                      ? t("link.signInStep.password")
                      : f.label,
                }))}
              />
            </Field>
          ) : null}
          <Field label={t("link.signInStep.username")}>
            <Input
              testID="link-username"
              value={username}
              onChangeText={setUsername}
              placeholder="username"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="username"
              textContentType="username"
              importantForAutofill="yes"
              editable={!busy}
            />
          </Field>
          <Field label={t("link.signInStep.password")}>
            <PasswordInput
              testID="link-password"
              value={password}
              onChangeText={setPassword}
              editable={!busy}
              onSubmitEditing={submit}
              {...PASSWORD}
            />
          </Field>
          <Button loading={busy} onPress={submit}>
            {t("link.signInStep.signIn")}
          </Button>
          <View className="flex-row justify-between">
            {form.kind === "password" ? (
              <TextLink
                label={t("link.signInStep.forgotPassword")}
                onPress={onReset}
              />
            ) : (
              <View />
            )}
            {signIn.registrationAllowed ? (
              <TextLink
                label={t("link.signInStep.makeAnAccount")}
                tone="brand"
                onPress={onSignup}
              />
            ) : null}
          </View>
        </StepBody>
      ) : null}

      {redirects.length > 0 ? (
        <View className="gap-2">
          {form ? (
            <Text className="text-center text-small text-fg-dim">
              {t("link.signInStep.or")}
            </Text>
          ) : null}
          {redirects.map((r) => (
            <Button
              key={`${r.methodId}:${r.instanceId ?? ""}`}
              variant="normal"

              onPress={() => onRedirect(r)}
              icon={<GlobeIcon />}
            >
              {t("link.signInStep.continueWith", { label: r.label })}
            </Button>
          ))}
        </View>
      ) : null}

      {passkey ? (
        <View className="gap-1">
          <Button
            variant="normal"

            onPress={onBrowser}
            icon={<PasskeyFillIcon />}
          >
            {t("link.signInStep.signInWithAPasskey")}
          </Button>
          <Text className="text-center text-small text-fg-dim">
            {t("link.signInStep.opensYourServerAposS")}
          </Text>
        </View>
      ) : browser ? (
        <View className="gap-1">
          <Button
            variant="ghost"

            onPress={onBrowser}
            icon={<GlobeIcon />}
          >
            {t("link.signInStep.signInInTheBrowser")}
          </Button>
          <Text className="text-center text-small text-fg-dim">
            {t("link.signInStep.opensYourServerAposS2")}
          </Text>
        </View>
      ) : null}

      {nothing ? (
        <StepBody>
          <Text className="text-normal text-error">
            {t("link.signInStep.thisServerHasNoSign")}
          </Text>
        </StepBody>
      ) : null}
    </View>
  );
}
