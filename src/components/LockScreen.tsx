import { useEffect, useRef, useState } from "react";
import { AppState, Keyboard, View } from "react-native";
import { useAppLock } from "@/contexts/AppLockContext";
import { Button, PinPad, PIN_LENGTH, ShortForm, Text } from "@/ui";
import { BrandMark } from "@/ui/BrandMark";
import { SIZES } from "@/constants/tokens";
import { t as tr } from "@/i18n";

interface LockScreenProps {
  title?: string;
  subtitle?: string;
  /**
   * Verify-mode overrides. When provided, the keypad calls these instead of the
   * context's unlock methods and does NOT change global lock state - used for
   * re-authentication (e.g. disabling app lock in Settings).
   */
  onVerifyPin?: (pin: string) => Promise<boolean>;
  onBiometric?: () => Promise<boolean>;
  /** Called after a successful PIN/biometric verification. */
  onSuccess?: () => void;
  /** When set, shows a Cancel affordance and makes the screen dismissible. */
  onCancel?: () => void;
}

/**
 * Full-screen 4-digit PIN gate. Used both as the app-lock overlay (default
 * mode) and as a re-auth screen in Settings (verify mode via props). The app
 * lock overlay asks for biometrics once per return to the app, after the
 * keyboard is gone. The OS device passcode is never offered as a fallback.
 */
export function LockScreen({
  title = tr("components.lockScreen.termixLocked"),
  subtitle = tr("components.lockScreen.enterYourPinToContinue"),
  onVerifyPin,
  onBiometric,
  onSuccess,
  onCancel,
}: LockScreenProps = {}) {
  const {
    hasBiometrics,
    unlockWithBiometrics,
    unlockWithPin,
    resumes,
    pinWaitMs,
  } = useAppLock();
  const [pin, setPin] = useState("");
  const [error, setError] = useState(false);

  const verifyPin = onVerifyPin ?? unlockWithPin;
  const biometric = onBiometric ?? unlockWithBiometrics;

  // The keyboard must never sit over the pad, and the prompt waits for it.
  const overlay = !onVerifyPin && !onBiometric;
  const prompting = useRef(false);
  useEffect(() => {
    if (!overlay) return;
    Keyboard.dismiss();
    setPin("");
    if (!hasBiometrics) return;
    const t = setTimeout(async () => {
      if (prompting.current || AppState.currentState !== "active") return;
      prompting.current = true;
      try {
        await unlockWithBiometrics();
      } finally {
        prompting.current = false;
      }
    }, 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [overlay, resumes, hasBiometrics]);

  useEffect(() => {
    if (pin.length !== PIN_LENGTH) return;
    verifyPin(pin).then((ok) => {
      if (ok) {
        onSuccess?.();
      } else {
        setError(true);
        setTimeout(() => {
          setPin("");
          setError(false);
        }, 600);
      }
    });
  }, [pin, verifyPin, onSuccess]);

  const waiting = pinWaitMs > 0;

  const handleBiometric = async () => {
    if (!hasBiometrics) return;
    const ok = await biometric();
    if (ok) onSuccess?.();
  };

  return (
    <View className="absolute inset-0 z-50" accessibilityViewIsModal>
      <ShortForm
        icon={<BrandMark size={SIZES.touch} />}
        title={title}
        hint={
          <Text
            className="text-center text-normal text-fg-dim"
            accessibilityLiveRegion="polite"
          >
            {waiting
              ? tr("components.lockScreen.tooManyTriesWaitSeconds", {
                  value: Math.ceil(pinWaitMs / 1000),
                })
              : subtitle}
          </Text>
        }
      >
        <PinPad
          value={pin}
          onChange={setPin}
          error={error}
          disabled={waiting}
          onBiometric={hasBiometrics ? handleBiometric : undefined}
        />
        {onCancel ? (
          <Button variant="ghost" className="self-center" onPress={onCancel}>
            {tr("components.lockScreen.cancel")}
          </Button>
        ) : null}
      </ShortForm>
    </View>
  );
}
