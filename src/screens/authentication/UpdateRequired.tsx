import { DownloadIcon } from "@/ui/icons";
import { useAppContext } from "@/contexts/AppContext";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useState, useEffect } from "react";
import Constants from "expo-constants";
import { Button, List, ListRow, LoadingState, ShortForm, Text } from "@/ui";
import { useThemeColor } from "@/contexts/ThemeContext";
import { getLatestGitHubRelease } from "@/core/updates";
import { t } from "@/i18n";

export default function UpdateRequired() {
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
      <ShortForm>
        <LoadingState
          label={t("authentication.updateRequired.loadingVersionInformation")}
        />
      </ShortForm>
    );
  }

  return (
    <ShortForm
      icon={<DownloadIcon color={color("warn")} />}
      title={t("authentication.updateRequired.updateAvailable")}
      hint={t("authentication.updateRequired.aNewerVersionOfThe")}
    >
      <List>
        <Version
          label={t("authentication.updateRequired.installed")}
          value={`v${currentMobileAppVersion}`}
        />
        <Version
          label={t("authentication.updateRequired.latest")}
          value={
            latestRelease?.version
              ? `v${latestRelease.version}`
              : t("authentication.updateRequired.unknown")
          }
        />
        {latestRelease?.tagName ? (
          <Version
            label={t("authentication.updateRequired.tag")}
            value={latestRelease.tagName}
          />
        ) : null}
      </List>
      <Button onPress={handleDismiss}>
        {t("authentication.updateRequired.continueAnyway")}
      </Button>
    </ShortForm>
  );
}

function Version({ label, value }: { label: string; value: string }) {
  return (
    <ListRow
      title={label}
      trailing={<Text className="text-normal text-fg-dim">{value}</Text>}
    />
  );
}
