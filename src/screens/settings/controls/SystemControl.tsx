import { useCallback, useEffect, useState } from "react";
import { useAppLock } from "@/contexts/AppLockContext";
import { useRepositories } from "@/core/data/hooks";
import type { Snippet } from "@/types";
import { Button, SettingRow, Switch } from "@/ui";
import {
  allowSnippet,
  DEFAULT_SYSTEM_PREFERENCES,
  isSnippetAllowed,
  loadSystemPreferences,
  onSystemPreferences,
  saveSystemPreferences,
  type SystemPreferences,
} from "@/widgets/system-preferences";
import { t } from "@/i18n";

/** What iOS shows and runs outside the app. */
export function SystemControl() {
  const { enabled: lockOn } = useAppLock();
  const repos = useRepositories();
  const [prefs, setPrefs] = useState<SystemPreferences>(
    DEFAULT_SYSTEM_PREFERENCES,
  );
  const [snippets, setSnippets] = useState<Snippet[]>([]);

  useEffect(() => {
    void loadSystemPreferences().then(setPrefs);
    return onSystemPreferences(setPrefs);
  }, []);

  useEffect(() => {
    repos.snippets
      .list()
      .then(setSnippets)
      .catch(() => {});
  }, [repos]);

  const toggle = useCallback(
    (key: "liveActivity" | "spotlight" | "namesWithLock") => (on: boolean) => {
      void saveSystemPreferences({ [key]: on });
    },
    [],
  );
  const allowed = snippets.filter((s) => isSnippetAllowed(prefs, s));

  return (
    <>
      <SettingRow
        label={t("settings.controls.systemControl.liveActivity")}
        description={t("settings.controls.systemControl.liveActivityHint")}
      >
        <Switch
          accessibilityLabel={t("settings.controls.systemControl.liveActivity")}
          checked={prefs.liveActivity}
          onChange={toggle("liveActivity")}
        />
      </SettingRow>
      <SettingRow
        label={t("settings.controls.systemControl.spotlight")}
        description={t("settings.controls.systemControl.spotlightHint")}
      >
        <Switch
          accessibilityLabel={t("settings.controls.systemControl.spotlight")}
          checked={prefs.spotlight}
          onChange={toggle("spotlight")}
        />
      </SettingRow>
      {lockOn ? (
        <SettingRow
          label={t("settings.controls.systemControl.namesWithLock")}
          description={t("settings.controls.systemControl.namesWithLockHint")}
        >
          <Switch
            accessibilityLabel={t(
              "settings.controls.systemControl.namesWithLock",
            )}
            checked={prefs.namesWithLock}
            onChange={toggle("namesWithLock")}
          />
        </SettingRow>
      ) : null}
      {allowed.map((snippet) => (
        <SettingRow
          key={snippet.id}
          label={snippet.name}
          description={t("settings.controls.systemControl.runsWithoutAsking")}
        >
          <Button
            variant="normal"
            size="sm"
            onPress={() => void allowSnippet(snippet, false)}
          >
            {t("settings.controls.systemControl.askAgain")}
          </Button>
        </SettingRow>
      ))}
    </>
  );
}
