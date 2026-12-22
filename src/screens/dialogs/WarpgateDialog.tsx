import { useState, useEffect, useCallback } from "react";
import { View, Linking } from "react-native";
import * as Clipboard from "expo-clipboard";
import { CopyIcon, CheckIcon, LinkExternalIcon } from "@/ui/icons";
import {
  Button,
  Card,
  Field,
  IconButton,
  Input,
  Label,
  Sheet,
  SheetBody,
  Text,
} from "@/ui";
import { showToast } from "@/utils/toast";
import { t } from "@/i18n";

interface WarpgateDialogProps {
  visible: boolean;
  url: string;
  securityKey: string;
  onContinue: () => void;
  onCancel: () => void;
}

export function WarpgateDialog({
  visible,
  url,
  securityKey,
  onContinue,
  onCancel,
}: WarpgateDialogProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!visible) setCopied(false);
  }, [visible]);

  const handleCopy = useCallback(async () => {
    try {
      await Clipboard.setStringAsync(url);
      setCopied(true);
      showToast.success(t("dialogs.warpgateDialog.urlCopied"));
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast.error(t("dialogs.warpgateDialog.failedToCopy"));
    }
  }, [url]);

  const handleOpenBrowser = useCallback(() => {
    if (url)
      Linking.openURL(url).catch(() =>
        showToast.error(t("dialogs.warpgateDialog.couldNotOpenBrowser")),
      );
  }, [url]);

  return (
    <Sheet
      scroll
      visible={visible}
      onClose={onCancel}
      title={t("dialogs.warpgateDialog.warpgateAuthentication")}
      description={t("dialogs.warpgateDialog.authenticateViaTheWarpgatePortal")}
      footer={
        <View className="flex-row flex-wrap gap-2">
          <Button variant="normal" onPress={onCancel} className="flex-1">
            {t("dialogs.warpgateDialog.cancel")}
          </Button>
          <Button
            variant="normal"
            onPress={handleOpenBrowser}
            icon={<LinkExternalIcon />}
            className="flex-1"
          >
            {t("dialogs.warpgateDialog.openBrowser")}
          </Button>
          <Button onPress={onContinue} className="flex-1">
            {t("dialogs.warpgateDialog.continue")}
          </Button>
        </View>
      }
    >
      <SheetBody>
        <View className="gap-1">
          <Label>{t("dialogs.warpgateDialog.securityKey")}</Label>
          <Card className="items-center p-3">
            <Text selectable weight="strong" className="font-mono text-title">
              {securityKey}
            </Text>
          </Card>
        </View>
        <Field label={t("dialogs.warpgateDialog.authUrl")}>
          <Input
            value={url}
            editable={false}
            autoCapitalize="none"
            className="font-mono"
            trailing={
              <IconButton
                small
                icon={copied ? CheckIcon : CopyIcon}
                label={
                  copied
                    ? t("dialogs.warpgateDialog.copied")
                    : t("dialogs.warpgateDialog.copy")
                }
                onPress={handleCopy}
              />
            }
          />
        </Field>
      </SheetBody>
    </Sheet>
  );
}
