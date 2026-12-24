import { useEffect, useState } from "react";
import { View } from "react-native";
import { LockIcon } from "@/ui/icons";
import { useThemeColor } from "@/contexts/ThemeContext";
import { PinPad, PIN_LENGTH, Sheet, SheetBody, Text } from "@/ui";
import { t } from "@/i18n";
import { toast } from "@/utils/toast";
import { toUserMessage } from "@/core/errors";

/**
 * Asks for a PIN on the number pad. `onSubmit` returns true when the PIN was
 * accepted, false to shake and clear it. Biometrics are optional.
 */
export function PinSheet({
  visible,
  title,
  description,
  onSubmit,
  onBiometric,
  onClose,
  waitMs = 0,
}: {
  visible: boolean;
  title: string;
  description?: string;
  onSubmit: (pin: string) => Promise<boolean>;
  onBiometric?: () => void;
  onClose: () => void;
  /** Time left before a PIN can be tried again. */
  waitMs?: number;
}) {
  const color = useThemeColor();
  const [pin, setPin] = useState("");
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!visible) {
      setPin("");
      setError(false);
    }
  }, [visible]);

  // A new question gets a clean pad.
  useEffect(() => {
    setPin("");
  }, [title]);

  useEffect(() => {
    if (pin.length !== PIN_LENGTH) return;
    let live = true;
    let shake: ReturnType<typeof setTimeout> | undefined;
    onSubmit(pin)
      .catch((e) => {
        toast.error(
          toUserMessage(
            e,
            t("settings.controls.securityControls.couldNotChangeThePin"),
          ),
        );
        return false;
      })
      .then((ok) => {
        if (!live || ok) return;
        setError(true);
        shake = setTimeout(() => {
          setPin("");
          setError(false);
        }, 500);
      });
    return () => {
      live = false;
      clearTimeout(shake);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pin]);

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={title}
      description={
        waitMs > 0
          ? t("settings.controls.pinSheet.waitSeconds", {
              value: Math.ceil(waitMs / 1000),
            })
          : description
      }
      icon={<LockIcon color={color("accent")} />}
    >
      <SheetBody>
        <View className="items-center gap-4 py-4">
          <PinPad
            value={pin}
            onChange={setPin}
            error={error}
            disabled={waitMs > 0}
            onBiometric={onBiometric}
          />
          <Text className="text-small text-fg-dim">
            {t("settings.controls.pinSheet.digits", { PIN_LENGTH })}
          </Text>
        </View>
      </SheetBody>
    </Sheet>
  );
}
