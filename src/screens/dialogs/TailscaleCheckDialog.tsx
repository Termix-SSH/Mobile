import { useCallback } from "react";
import { View, Linking } from "react-native";
import * as Clipboard from "expo-clipboard";
import { CopyIcon, LinkExternalIcon } from "@/ui/icons";
import { Sheet, SheetBody, Button, Text } from "@/ui";
import { showToast } from "@/utils/toast";
import { t } from "@/i18n";

interface TailscaleCheckDialogProps {
  visible: boolean;
  url: string;
  message: string;
  title?: string;
  onCancel: () => void;
}

export function TailscaleCheckDialog({
  visible,
  url,
  message,
  title,
  onCancel,
}: TailscaleCheckDialogProps) {
  const handleCopy = useCallback(async () => {
    try {
      await Clipboard.setStringAsync(url);
      showToast.success(t("dialogs.tailscaleCheckDialog.urlCopied"));
    } catch {
      showToast.error(t("dialogs.tailscaleCheckDialog.failedToCopy"));
    }
  }, [url]);

  const handleOpenBrowser = useCallback(() => {
    if (url) {
      Linking.openURL(url).catch(() =>
        showToast.error(t("dialogs.tailscaleCheckDialog.couldNotOpenBrowser")),
      );
    }
  }, [url]);

  return (
    <Sheet
      scroll
      visible={visible}
      onClose={onCancel}
      title={title || t("dialogs.tailscaleCheckDialog.tailscaleSshCheck")}
      description={
        message ||
        t("dialogs.tailscaleCheckDialog.completeTheTailscaleSshCheck")
      }
      footer={
        <View className="flex-row flex-wrap gap-2">
          <Button variant="normal" onPress={onCancel} className="flex-1">
            {t("dialogs.tailscaleCheckDialog.cancel")}
          </Button>
          <Button
            variant="normal"
            onPress={handleCopy}
            disabled={!url}
            icon={<CopyIcon />}
            className="flex-1"
          >
            {t("dialogs.tailscaleCheckDialog.copyUrl")}
          </Button>
          <Button
            onPress={handleOpenBrowser}
            disabled={!url}
            icon={<LinkExternalIcon />}
            className="flex-1"
          >
            {t("dialogs.tailscaleCheckDialog.openBrowser")}
          </Button>
        </View>
      }
    >
      <SheetBody>
        <Text selectable className="font-mono text-small text-fg-dim">
          {url}
        </Text>
      </SheetBody>
    </Sheet>
  );
}
