import { useEffect, useState } from "react";
import { View } from "react-native";
import { ShieldCheckIcon, KeyIcon, LockIcon, ClockIcon } from "@/ui/icons";
import {
  Button,
  ErrorLine,
  Input,
  PasswordInput,
  Segmented,
  Sheet,
  SheetBody,
  Text,
} from "@/ui";
import { SIZES } from "@/constants/tokens";
import { useThemeColor } from "@/contexts/ThemeContext";
import { SessionAuthOverrides } from "@/types";
import type { SessionConnectState } from "./useSessionConnect";
import { t as tr } from "@/i18n";

function useTotpCountdown() {
  const [secondsLeft, setSecondsLeft] = useState(
    () => 30 - (Math.floor(Date.now() / 1000) % 30),
  );
  useEffect(() => {
    const interval = setInterval(() => {
      setSecondsLeft(30 - (Math.floor(Date.now() / 1000) % 30));
    }, 1000);
    return () => clearInterval(interval);
  }, []);
  return secondsLeft;
}

export function AuthDialogs({
  state,
  errorMessage,
  onSubmitTotp,
  onSubmitWarpgate,
  onSubmitAuth,
  onCancel,
  browserSignIn,
}: {
  browserSignIn?: { url: string; securityKey: string } | null;
  state: SessionConnectState;
  errorMessage?: string;
  onSubmitTotp: (code: string) => Promise<void>;
  onSubmitWarpgate?: (url: string, securityKey?: string) => Promise<void>;
  onSubmitAuth: (overrides: SessionAuthOverrides) => void;
  onCancel: () => void;
}) {
  const color = useThemeColor();

  // --- TOTP ---
  const [code, setCode] = useState("");
  const [totpBusy, setTotpBusy] = useState(false);
  const totpCountdown = useTotpCountdown();
  useEffect(() => {
    if (state !== "totp") {
      setCode("");
      setTotpBusy(false);
    }
  }, [state]);

  const submitTotp = async () => {
    if (code.trim().length < 6) return;
    setTotpBusy(true);
    try {
      await onSubmitTotp(code.trim());
    } catch {
      // error surfaced via errorMessage; keep dialog open
    } finally {
      setTotpBusy(false);
    }
  };

  // --- Warpgate ---
  const [wgUrl, setWgUrl] = useState("");
  const [wgKey, setWgKey] = useState("");
  const [wgBusy, setWgBusy] = useState(false);
  useEffect(() => {
    if (state !== "warpgate") {
      setWgUrl("");
      setWgKey("");
      setWgBusy(false);
    } else if (browserSignIn) {
      setWgUrl(browserSignIn.url);
      setWgKey(browserSignIn.securityKey);
    }
  }, [state, browserSignIn]);

  const submitWarpgate = async () => {
    if (!wgUrl.trim()) return;
    setWgBusy(true);
    try {
      await onSubmitWarpgate?.(wgUrl, wgKey || undefined);
    } catch {
      // error surfaced via errorMessage
    } finally {
      setWgBusy(false);
    }
  };

  // --- Interactive auth (password / key / passphrase) ---
  const [authMethod, setAuthMethod] = useState<"password" | "key">("password");
  const [authPassword, setAuthPassword] = useState("");
  const [authKey, setAuthKey] = useState("");
  const [authKeyPassword, setAuthKeyPassword] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  useEffect(() => {
    if (state !== "auth") {
      setAuthPassword("");
      setAuthKey("");
      setAuthKeyPassword("");
      setAuthBusy(false);
    }
  }, [state]);

  const submitAuth = () => {
    setAuthBusy(true);
    if (authMethod === "password") {
      onSubmitAuth({ userProvidedPassword: authPassword });
    } else {
      onSubmitAuth({
        userProvidedSshKey: authKey,
        userProvidedKeyPassword: authKeyPassword || undefined,
      });
    }
    // authBusy is reset when state leaves "auth" (via the useEffect above)
  };

  const totpExpiringSoon = totpCountdown <= 5;

  return (
    <>
      {/* TOTP */}
      <Sheet
        scroll
        visible={state === "totp"}
        onClose={onCancel}
        icon={<ShieldCheckIcon color={color("fg-dim")} />}
        title={tr("sessions.shared.authDialogs.twoFactorAuthentication")}
        description={tr("sessions.shared.authDialogs.enterThe6DigitCode")}
        footer={
          <View className="flex-row gap-2">
            <Button variant="normal" className="flex-1" onPress={onCancel}>
              {tr("sessions.shared.authDialogs.cancel")}
            </Button>
            <Button
              className="flex-1"
              onPress={submitTotp}
              loading={totpBusy}
              disabled={code.trim().length < 6}
            >
              {tr("sessions.shared.authDialogs.verify")}
            </Button>
          </View>
        }
      >
        <SheetBody>
          <Input
            value={code}
            onChangeText={(t) => setCode(t.replace(/[^0-9]/g, "").slice(0, 6))}
            placeholder="000000"
            keyboardType="number-pad"
            autoFocus
            maxLength={6}
          />
          <View className="flex-row items-center gap-1">
            <ClockIcon
              size={14}
              color={color(totpExpiringSoon ? "error" : "fg-dim")}
            />
            <Text
              className={`text-small ${totpExpiringSoon ? "text-error" : "text-fg-dim"}`}
            >
              {tr(
                totpExpiringSoon
                  ? "sessions.shared.authDialogs.codeExpiresInSGet"
                  : "sessions.shared.authDialogs.secondsLeft",
                { totpCountdown },
              )}
            </Text>
          </View>
          {errorMessage ? <ErrorLine>{errorMessage}</ErrorLine> : null}
        </SheetBody>
      </Sheet>

      {/* Warpgate */}
      <Sheet
        scroll
        visible={state === "warpgate"}
        onClose={onCancel}
        icon={<KeyIcon color={color("fg-dim")} />}
        title={tr("sessions.shared.authDialogs.warpgateAuthentication")}
        description={tr(
          "sessions.shared.authDialogs.confirmTheWarpgateAuthenticationUrl",
        )}
        footer={
          <View className="flex-row gap-2">
            <Button variant="normal" className="flex-1" onPress={onCancel}>
              {tr("sessions.shared.authDialogs.cancel")}
            </Button>
            <Button
              className="flex-1"
              onPress={submitWarpgate}
              loading={wgBusy}
              disabled={!wgUrl.trim()}
            >
              {tr("sessions.shared.authDialogs.authenticate")}
            </Button>
          </View>
        }
      >
        <SheetBody>
          <View className="gap-3">
            <Input
              value={wgUrl}
              onChangeText={setWgUrl}
              placeholder={tr("sessions.shared.authDialogs.warpgateUrl")}
              autoCapitalize="none"
            />
            <PasswordInput
              value={wgKey}
              onChangeText={setWgKey}
              placeholder={tr(
                "sessions.shared.authDialogs.securityKeyOptional",
              )}
              autoCapitalize="none"
            />
          </View>
          {errorMessage ? <ErrorLine>{errorMessage}</ErrorLine> : null}
        </SheetBody>
      </Sheet>

      {/* Interactive auth */}
      <Sheet
        scroll
        visible={state === "auth"}
        onClose={onCancel}
        icon={<LockIcon color={color("fg-dim")} />}
        title={tr("sessions.shared.authDialogs.authenticationRequired")}
        description={tr(
          "sessions.shared.authDialogs.thisHostNeedsCredentialsTo",
        )}
        footer={
          <View className="flex-row gap-2">
            <Button variant="normal" className="flex-1" onPress={onCancel}>
              {tr("sessions.shared.authDialogs.cancel")}
            </Button>
            <Button
              className="flex-1"
              onPress={submitAuth}
              loading={authBusy}
              disabled={
                authMethod === "password" ? !authPassword : !authKey.trim()
              }
            >
              {tr("sessions.shared.authDialogs.connect")}
            </Button>
          </View>
        }
      >
        <SheetBody>
          <Segmented<"password" | "key">
            options={[
              {
                value: "password",
                label: tr("sessions.shared.authDialogs.password"),
              },
              { value: "key", label: tr("sessions.shared.authDialogs.sshKey") },
            ]}
            value={authMethod}
            onChange={setAuthMethod}
          />
          {authMethod === "password" ? (
            <PasswordInput
              value={authPassword}
              onChangeText={setAuthPassword}
              placeholder={tr("sessions.shared.authDialogs.password")}
              autoCapitalize="none"
              autoFocus
            />
          ) : (
            <View className="gap-3">
              <Input
                value={authKey}
                onChangeText={setAuthKey}
                placeholder={tr("sessions.shared.authDialogs.pastePrivateKey")}
                multiline
                numberOfLines={4}
                autoCapitalize="none"
                style={{ minHeight: SIZES.touch * 2, textAlignVertical: "top" }}
              />
              <PasswordInput
                value={authKeyPassword}
                onChangeText={setAuthKeyPassword}
                placeholder={tr(
                  "sessions.shared.authDialogs.keyPassphraseOptional",
                )}
                autoCapitalize="none"
              />
            </View>
          )}
          {errorMessage ? <ErrorLine>{errorMessage}</ErrorLine> : null}
        </SheetBody>
      </Sheet>
    </>
  );
}
