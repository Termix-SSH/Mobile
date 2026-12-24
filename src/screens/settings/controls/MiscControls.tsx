import { useState } from "react";
import { Platform } from "react-native";
import Constants from "expo-constants";
import { useAccounts } from "@/core/accounts";
import { clearRecent } from "@/core/hosts/recent";
import { getLatestGitHubRelease, isNewerVersion } from "@/core/updates";
import { setUiPrefs, useUiPrefs } from "@/core/ui-prefs";
import {
  Button,
  SectionCard,
  SettingBlock,
  SettingRow,
  Switch,
  Text,
} from "@/ui";
import { toast } from "@/utils/toast";
import { BackgroundSessionsSection } from "../BackgroundSessionsSection";
import { deviceWord } from "@/utils/device-word";
import { saveSetting } from "@/utils/save-setting";
import { t } from "@/i18n";

export function BackgroundSessionsControl() {
  return (
    <SectionCard title={t("settings.schema.items.backgroundSessions")}>
      <BackgroundSessionsSection />
    </SectionCard>
  );
}

export function KeepScreenOnControl() {
  const { keepScreenOn } = useUiPrefs();
  return (
    <SettingRow
      label={t("settings.schema.items.keepScreenOn")}
      description={t("settings.schema.items.keepScreenOnDescription")}
    >
      <Switch
        checked={keepScreenOn}
        onChange={(on) => saveSetting(setUiPrefs({ keepScreenOn: on }))}
        accessibilityLabel={t("settings.schema.items.keepScreenOn")}
      />
    </SettingRow>
  );
}

export function PrivacyNoteControl() {
  return (
    <SettingBlock
      hint={t("settings.controls.miscControls.hostsCredentialsAndSnippetsAre", {
        deviceWord,
      })}
    />
  );
}

export function ClearRecentControl() {
  const { accounts: list } = useAccounts();
  const [busy, setBusy] = useState(false);
  return (
    <SettingRow
      label={t("settings.controls.miscControls.recentHosts")}
      description={t("settings.controls.miscControls.forgetTheHostsYouOpened")}
    >
      <Button
        variant="normal"
        size="sm"
        loading={busy}
        onPress={async () => {
          setBusy(true);
          try {
            await Promise.all(list.map((a) => clearRecent(a.id)));
            toast.success(
              t("settings.controls.miscControls.recentHostsCleared"),
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        {t("settings.controls.miscControls.clear")}
      </Button>
    </SettingRow>
  );
}

export function VersionControl() {
  const version = Constants.expoConfig?.version ?? "";
  const [state, setState] = useState<"idle" | "busy">("idle");
  const check = async () => {
    setState("busy");
    try {
      const latest = await getLatestGitHubRelease();
      if (!latest)
        toast.error(
          t("settings.controls.miscControls.couldNotCheckForUpdates"),
        );
      else if (isNewerVersion(latest.version, version)) {
        toast.info(
          t("settings.controls.miscControls.versionIsOutUpdateFrom", {
            version: latest.version,
          }),
        );
      } else
        toast.success(
          t("settings.controls.miscControls.youHaveTheNewestVersion"),
        );
    } finally {
      setState("idle");
    }
  };
  return (
    <>
      <SettingRow
        label={t("settings.controls.miscControls.termixMobile")}
        description={Platform.OS === "ios" ? "iOS" : "Android"}
      >
        <Text className="text-normal text-fg-dim">
          {version ? `v${version}` : "-"}
        </Text>
      </SettingRow>
      <SettingRow label={t("settings.controls.miscControls.updates")}>
        <Button
          variant="normal"
          size="sm"
          loading={state === "busy"}
          onPress={check}
        >
          {t("settings.controls.miscControls.check")}
        </Button>
      </SettingRow>
    </>
  );
}
