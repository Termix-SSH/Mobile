import { View } from "react-native";
import { Spinner } from "@/ui/Spinner";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AlertIcon, DownloadIcon } from "@/ui/icons";
import { useAppContext } from "@/contexts/AppContext";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useState, useEffect } from "react";
import Constants from "expo-constants";
import { Text, Button, Label } from "@/ui";
import { ScreenHeader } from "@/components/Screen";
import { useThemeColor } from "@/contexts/ThemeContext";
import { getLatestGitHubRelease } from "@/core/updates";
import { t } from "@/i18n";

export default function UpdateRequired() {
  const insets = useSafeAreaInsets();
  const color = useThemeColor();
  const { setShowUpdateScreen } = useAppContext();
  const [latestRelease, setLatestRelease] = useState<{
    version: string;
    tagName: string;
    publishedAt: string;
  } | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const currentMobileAppVersion = Constants.expoConfig?.version || "1.0.0";

  useEffect(() => {
    const fetchVersionInfo = async () => {
      try {
        setLatestRelease(await getLatestGitHubRelease());
      } catch {
        // best-effort
      } finally {
        setIsLoading(false);
      }
    };
    fetchVersionInfo();
  }, []);

  const handleDismiss = async () => {
    try {
      await AsyncStorage.setItem(
        "dismissedUpdateVersion",
        latestRelease?.version || "unknown",
      );
    } finally {
      setShowUpdateScreen(false);
    }
  };

  if (isLoading) {
    return (
      <View
        className="flex-1 items-center justify-center bg-background"
        style={{
          paddingTop: insets.top,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        }}
      >
        <Spinner size="large" color={color("accent-brand")} />
        <Text className="mt-4 text-sm text-muted-foreground">
          {t("authentication.updateRequired.loadingVersionInformation")}
        </Text>
      </View>
    );
  }

  return (
    <View
      className="flex-1 bg-background"
      style={{
        paddingTop: insets.top,
        paddingLeft: insets.left,
        paddingRight: insets.right,
      }}
    >
      <ScreenHeader
        title={t("authentication.updateRequired.updateAvailable")}
        headerLeft={<AlertIcon size={20} color={color("warning")} />}
      />

      <View className="flex-1 px-5 py-6">
        <View className="border border-border bg-card p-5">
          <View className="mb-3 flex-row items-center gap-2.5">
            <DownloadIcon size={18} color={color("accent-brand")} />
            <Text weight="bold" className="text-base text-foreground">
              {t("authentication.updateRequired.newVersionAvailable")}
            </Text>
          </View>

          <Text className="mb-5 text-sm leading-5 text-muted-foreground">
            {t("authentication.updateRequired.aNewerVersionOfThe")}
          </Text>

          <View className="border border-border bg-muted/40 p-3.5">
            <Label className="mb-3">
              {t("authentication.updateRequired.versionInformation")}
            </Label>
            <View className="gap-2">
              <View className="flex-row justify-between">
                <Text className="text-xs text-muted-foreground">
                  {t("authentication.updateRequired.installed")}
                </Text>
                <Text className="text-xs text-destructive-text">
                  v{currentMobileAppVersion}
                </Text>
              </View>
              <View className="flex-row justify-between">
                <Text className="text-xs text-muted-foreground">
                  {t("authentication.updateRequired.latest")}
                </Text>
                <Text className="text-xs text-accent-text">
                  v
                  {latestRelease?.version ||
                    t("authentication.updateRequired.unknown")}
                </Text>
              </View>
              {latestRelease?.tagName ? (
                <View className="flex-row justify-between">
                  <Text className="text-xs text-muted-foreground">
                    {t("authentication.updateRequired.tag")}
                  </Text>
                  <Text className="text-xs text-muted-foreground">
                    {latestRelease.tagName}
                  </Text>
                </View>
              ) : null}
            </View>
          </View>
        </View>
      </View>

      <View className="px-5" style={{ paddingBottom: insets.bottom + 20 }}>
        <Button variant="default" size="lg" onPress={handleDismiss}>
          {t("authentication.updateRequired.continueAnyway")}
        </Button>
      </View>
    </View>
  );
}
