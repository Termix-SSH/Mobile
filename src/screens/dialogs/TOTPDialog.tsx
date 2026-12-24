import { useState, useEffect, useCallback } from "react";
import { View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { PasteIcon } from "@/ui/icons";
import { Button, IconButton, Input, Sheet, SheetBody } from "@/ui";
import { t as tr } from "@/i18n";

interface TOTPDialogProps {
  visible: boolean;
  onSubmit: (code: string) => void;
  onCancel: () => void;
  prompt?: string;
  isPasswordPrompt?: boolean;
}

export function TOTPDialog({
  visible,
  onSubmit,
  onCancel,
  prompt,
  isPasswordPrompt = false,
}: TOTPDialogProps) {
  const [code, setCode] = useState("");

  useEffect(() => {
    if (!visible) {
      setCode("");
    }
  }, [visible]);

  const handleSubmit = useCallback(() => {
    if (!code.trim()) return;
    // A password can start or end with a space.
    onSubmit(isPasswordPrompt ? code : code.trim());
  }, [code, isPasswordPrompt, onSubmit]);

  const handlePaste = useCallback(async () => {
    try {
      const text = await Clipboard.getStringAsync();
      if (text) {
        setCode(isPasswordPrompt ? text : text.replace(/\D/g, "").slice(0, 6));
      }
    } catch {}
  }, [isPasswordPrompt]);

  const title =
    prompt ||
    (isPasswordPrompt
      ? tr("dialogs.tOTPDialog.passwordRequired")
      : tr("dialogs.tOTPDialog.twoFactorAuthentication"));
  const description = isPasswordPrompt
    ? tr("dialogs.tOTPDialog.enterYourPasswordToContinue")
    : tr("dialogs.tOTPDialog.enterThe6DigitCode");

  return (
    <Sheet
      scroll
      visible={visible}
      onClose={onCancel}
      title={title}
      description={description}
      footer={
        <View className="flex-row gap-2">
          <Button variant="normal" className="flex-1" onPress={onCancel}>
            {tr("dialogs.tOTPDialog.cancel")}
          </Button>
          <Button
            className="flex-1"
            onPress={handleSubmit}
            disabled={
              !code.trim() || (!isPasswordPrompt && code.trim().length < 6)
            }
          >
            {isPasswordPrompt
              ? tr("dialogs.tOTPDialog.submit")
              : tr("dialogs.tOTPDialog.verify")}
          </Button>
        </View>
      }
    >
      <SheetBody>
        <Input
          value={code}
          onChangeText={(t) =>
            setCode(isPasswordPrompt ? t : t.replace(/[^0-9]/g, "").slice(0, 6))
          }
          placeholder={
            isPasswordPrompt ? tr("dialogs.tOTPDialog.password") : "000000"
          }
          keyboardType={isPasswordPrompt ? "default" : "number-pad"}
          secureTextEntry={isPasswordPrompt}
          autoFocus
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="off"
          maxLength={isPasswordPrompt ? undefined : 6}
          onSubmitEditing={handleSubmit}
          trailing={
            <IconButton
              small
              icon={PasteIcon}
              label={tr("dialogs.tOTPDialog.pasteCode")}
              onPress={handlePaste}
            />
          }
        />
      </SheetBody>
    </Sheet>
  );
}
