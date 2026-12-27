import { useCallback, useEffect, useState } from "react";
import { Platform } from "react-native";
import { Button, SettingBlock, SettingRow, Switch } from "@/ui";
import { backgroundSessions } from "@/core/sessions/background";
import { sessionLifecycle } from "@/core/sessions/lifecycle";
import {
  ignoresBatteryOptimizations,
  isSessionServiceAvailable,
  notificationsEnabled,
  openBatteryOptimizationSettings,
  openNotificationSettings,
} from "@/modules/termix-session-service";
import { saveSetting } from "@/utils/save-setting";
import { t } from "@/i18n";

interface Snapshot {
  enabled: boolean;
  battery: boolean;
  notifications: boolean;
  lowPower: boolean;
}

const read = (): Snapshot => ({
  enabled: backgroundSessions.isEnabled,
  battery: ignoresBatteryOptimizations(),
  notifications: notificationsEnabled(),
  lowPower: sessionLifecycle.isLowPower,
});

/** How open sessions behave when the app leaves the screen. */
export function BackgroundSessionsSection({
  os = Platform.OS,
}: {
  /** Test seam. */
  os?: string;
}) {
  const [state, setState] = useState(read);
  // Settings may change in the system screens; look again when back.
  const refresh = useCallback(() => setState(read()), []);
  useEffect(() => sessionLifecycle.watch(refresh), [refresh]);

  if (os === "web") return null;
  const android = os === "android" && isSessionServiceAvailable;

  return (
    <>
      {android ? (
        <>
          <SettingRow
            label={t("settings.backgroundSessionsSection.keepSessionsRunning")}
            description={t(
              "settings.backgroundSessionsSection.showsANotificationWhileSessions",
            )}
          >
            <Switch
              checked={state.enabled}
              onChange={(on) => {
                saveSetting(backgroundSessions.setEnabled(on).finally(refresh));
              }}
              accessibilityLabel={t(
                "settings.backgroundSessionsSection.keepSessionsRunning",
              )}
            />
          </SettingRow>
          <SettingBlock
            label={t("settings.backgroundSessionsSection.batteryOptimization")}
            hint={
              state.battery
                ? t(
                    "settings.backgroundSessionsSection.termixIsNotRestrictedSo",
                  )
                : t(
                    "settings.backgroundSessionsSection.androidMayStillStopSessions",
                  )
            }
          >
            {!state.battery ? (
              <Button
                variant="normal"
                className="self-start"
                onPress={() => openBatteryOptimizationSettings()}
              >
                {t("settings.backgroundSessionsSection.openBatterySettings")}
              </Button>
            ) : null}
          </SettingBlock>
          {!state.notifications ? (
            <SettingBlock
              label={t(
                "settings.backgroundSessionsSection.notificationsAreOff",
              )}
              hint={t(
                "settings.backgroundSessionsSection.sessionsStillRunButThe",
              )}
            >
              <Button
                variant="normal"
                className="self-start"
                onPress={() => openNotificationSettings()}
              >
                {t(
                  "settings.backgroundSessionsSection.openNotificationSettings",
                )}
              </Button>
            </SettingBlock>
          ) : null}
        </>
      ) : (
        <SettingBlock
          hint={
            os === "android"
              ? t("settings.backgroundSessionsSection.thisBuildCanTKeep")
              : t("settings.backgroundSessionsSection.iosStopsAppsSoonAfter")
          }
        />
      )}
      {state.lowPower ? (
        <SettingBlock
          hint={t(
            "settings.backgroundSessionsSection.isOnTermixChecksConnections",
            {
              value:
                os === "ios"
                  ? t("settings.backgroundSessionsSection.lowPowerMode")
                  : t("settings.backgroundSessionsSection.batterySaver"),
            },
          )}
        />
      ) : null}
    </>
  );
}
