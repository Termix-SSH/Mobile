import { useEffect } from "react";
import { useAppLock } from "@/contexts/AppLockContext";
import { liveActivity } from "@/core/sessions/live-activity";
import { loadWidgetPreferences, onWidgetPreferences } from "./preferences";
import { republishWithPreferences } from "./publish";
import {
  appLockOn,
  loadSystemPreferences,
  namesAllowed,
  onSystemPreferences,
} from "./system-preferences";

/** Keeps the Live Activity and the phone's search in step with the settings. */
export function useSystemFeatures() {
  // Turning App Lock on or off changes what may show outside the app.
  const { enabled } = useAppLock();
  useEffect(() => {
    const apply = async () => {
      const [prefs, widgets, lock] = await Promise.all([
        loadSystemPreferences(),
        loadWidgetPreferences(),
        appLockOn(),
      ]);
      liveActivity.setOptions({
        on: prefs.liveActivity,
        names: widgets.enabled && namesAllowed(prefs, lock),
      });
    };
    const changed = () => {
      void apply();
      void republishWithPreferences();
    };
    changed();
    const stops = [
      onSystemPreferences(changed),
      onWidgetPreferences(() => void apply()),
    ];
    return () => stops.forEach((stop) => stop());
  }, [enabled]);
}
