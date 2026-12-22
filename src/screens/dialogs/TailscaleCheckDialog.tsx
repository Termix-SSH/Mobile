import { useCallback } from "react";
import { Linking } from "react-native";
import * as Clipboard from "expo-clipboard";
import { CopyIcon, LinkExternalIcon } from "@/ui/icons";
import { Button, IconButton, Input, Sheet, SheetBody } from "@/ui";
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
        <>
          <Button variant="normal" onPress={onCancel}>
            {t("dialogs.tailscaleCheckDialog.cancel")}
          </Button>
          <Button
            onPress={handleOpenBrowser}
            disabled={!url}
            icon={<LinkExternalIcon />}
          >
            {t("dialogs.tailscaleCheckDialog.openBrowser")}
          </Button>
        </>
      }
    >
      <SheetBody>
        <Input
          value={url}
          editable={false}
          className="font-mono"
          accessibilityLabel={t("dialogs.warpgateDialog.authUrl")}
          trailing={
            <IconButton
              small
              icon={CopyIcon}
              label={t("dialogs.tailscaleCheckDialog.copyUrl")}
              disabled={!url}
              onPress={handleCopy}
            />
          }
        />
      </SheetBody>
    </Sheet>
  );
}
