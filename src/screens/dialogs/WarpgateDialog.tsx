import { useState, useEffect, useCallback } from "react";
import { View, Linking } from "react-native";
import * as Clipboard from "expo-clipboard";
import { ShieldIcon, CopyIcon, CheckIcon, LinkExternalIcon } from "@/ui/icons";
import { Sheet, SheetBody, Button, Text, Input } from "@/ui";
import { useThemeColor } from "@/contexts/ThemeContext";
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
  const color = useThemeColor();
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
      icon={<ShieldIcon size={18} color={color("accent-brand")} />}
      title={t("dialogs.warpgateDialog.warpgateAuthentication")}
      description={t("dialogs.warpgateDialog.authenticateViaTheWarpgatePortal")}
      footer={
        <View className="flex-1 flex-row flex-wrap gap-2">
          <Button variant="muted" onPress={onCancel} className="flex-1">
            {t("dialogs.warpgateDialog.cancel")}
          </Button>
          <Button
            variant="muted"
            onPress={handleOpenBrowser}
            icon={<LinkExternalIcon size={13} color={color("accent-brand")} />}
            className="flex-1 border-accent-brand/40"
            textClassName="text-accent-text"
          >
            {t("dialogs.warpgateDialog.openBrowser")}
          </Button>
          <Button variant="default" onPress={onContinue} className="flex-1">
            {t("dialogs.warpgateDialog.continue")}
          </Button>
        </View>
      }
    >
      <SheetBody>
        {/* Security key - displayed prominently */}
        <View className="mb-4">
          <Text className="mb-1.5 text-xs uppercase tracking-wider text-muted-foreground">
            {t("dialogs.warpgateDialog.securityKey")}
          </Text>
          <View className="items-center border border-accent-brand/30 bg-accent-brand/5 px-4 py-3">
            <Text
              className="text-2xl text-accent-text"
              weight="bold"
              style={{ letterSpacing: 4, fontFamily: "monospace" }}
            >
              {securityKey}
            </Text>
          </View>
        </View>

        {/* Auth URL */}
        <View>
          <Text className="mb-1.5 text-xs uppercase tracking-wider text-muted-foreground">
            {t("dialogs.warpgateDialog.authUrl")}
          </Text>
          <Input
            value={url}
            editable={false}
            autoCapitalize="none"
            trailing={
              <Button
                variant={copied ? "default" : "ghost"}
                size="icon"
                accessibilityLabel={
                  copied
                    ? t("dialogs.warpgateDialog.copied")
                    : t("dialogs.warpgateDialog.copy")
                }
                onPress={handleCopy}
                className="h-8 w-8"
              >
                {copied ? (
                  <CheckIcon size={14} color={color("accent-brand")} />
                ) : (
                  <CopyIcon size={14} color={color("muted-foreground")} />
                )}
              </Button>
            }
            style={{ fontSize: 11 }}
          />
        </View>
      </SheetBody>
    </Sheet>
  );
}
