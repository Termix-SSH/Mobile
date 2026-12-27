import { useTerminalSessions } from "@/contexts/TerminalSessionsContext";
import { useUiPrefs } from "@/core/ui-prefs";
import { useKeepScreenOn } from "@/utils/keep-screen-on";

/** Keeps the screen on while a session is open, when the setting says so. */
export function KeepScreenOn() {
  const { sessions } = useTerminalSessions();
  useKeepScreenOn(useUiPrefs().keepScreenOn && sessions.length > 0);
  return null;
}
