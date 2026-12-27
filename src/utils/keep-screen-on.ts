import { useEffect, useId } from "react";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";

/** Stops the screen from turning off while `on` is true and this is mounted. */
export function useKeepScreenOn(on: boolean): void {
  const tag = useId();
  useEffect(() => {
    if (!on) return;
    // Fails only when the app is going away.
    activateKeepAwakeAsync(tag).catch(() => {});
    return () => {
      deactivateKeepAwake(tag).catch(() => {});
    };
  }, [on, tag]);
}
