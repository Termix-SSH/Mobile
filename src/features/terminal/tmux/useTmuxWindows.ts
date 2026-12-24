import { useCallback, useState, type RefObject } from "react";
import type { HostConnection, TransportKind } from "@/core/transport";
import { t } from "@/i18n";
import { showToast } from "@/utils/toast";
import { listWindowsCommand, parseWindows, type TmuxWindow } from "./tmux";

/** The windows of the tab's tmux session, for the switcher sheet. */
export function useTmuxWindows({
  connRef,
  transportRef,
  tmuxSessionRef,
  tmuxPrefix,
}: {
  connRef: RefObject<HostConnection | null>;
  transportRef: RefObject<TransportKind | null>;
  tmuxSessionRef: RefObject<string | null>;
  tmuxPrefix: string;
}) {
  const [tmuxWindows, setTmuxWindows] = useState<TmuxWindow[] | null>(null);
  const openTmuxWindows = useCallback(async () => {
    // Only a phone shell can list them; through the server, tmux's own chooser.
    if (transportRef.current !== "local") {
      connRef.current?.sendInput(`${tmuxPrefix}w`);
      return;
    }
    const found = await connRef.current
      ?.exec(listWindowsCommand(), 10)
      .catch(() => null);
    const all = parseWindows(found?.stdout ?? "");
    const session = tmuxSessionRef.current;
    const mine = session ? all.filter((w) => w.session === session) : all;
    if (mine.length === 0) {
      showToast.info(t("terminal.noTmuxWindows"));
      return;
    }
    setTmuxWindows(mine);
  }, [tmuxPrefix]);

  return { tmuxWindows, setTmuxWindows, openTmuxWindows };
}
