import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type RefObject,
} from "react";
import type { useSessionRepositories } from "@/core/data/hooks";
import type { HostConnection } from "@/core/transport";
import type { SSHHost } from "@/types";
import { CommandLineTracker } from "./history/capture";
import type { PromptWatcher } from "./password-prompt";

/**
 * Follows the typed command line, keeps what was run, and offers it back while
 * typing.
 */
export function useCommandHistory({
  host,
  historyOn,
  suggest,
  repos,
  connRef,
  watcherRef,
}: {
  host: SSHHost;
  historyOn: boolean;
  /** Suggestions are turned on. */
  suggest: boolean;
  repos: ReturnType<typeof useSessionRepositories>;
  connRef: RefObject<HostConnection | null>;
  /** Knows when the line being typed is a password. */
  watcherRef: RefObject<PromptWatcher | null>;
}) {
  const hostRef = useRef(host);
  hostRef.current = host;
  const historyOnRef = useRef(historyOn);
  historyOnRef.current = historyOn;
  const [tracker] = useState(
    () =>
      new CommandLineTracker({
        onSubmit: (line, save) => {
          const h = hostRef.current;
          if (!save || !historyOnRef.current || !(h.id > 0)) return;
          repos.commandHistory.add(h, line).catch(() => {});
        },
        isPasswordInput: () => watcherRef.current?.atPasswordPrompt() ?? false,
      }),
  );

  const suggestionsOn = suggest && historyOn;
  const [history, setHistory] = useState<string[]>([]);
  useEffect(() => {
    if (!suggestionsOn || !(host.id > 0)) return;
    const load = () =>
      repos.commandHistory
        .list(host)
        .then(setHistory)
        .catch(() => {});
    load();
    return repos.commandHistory.subscribe(load);
  }, [suggestionsOn, host, repos]);

  const sendInput = useCallback(
    (data: string) => {
      tracker.track(data);
      connRef.current?.sendInput(data);
    },
    [tracker, connRef],
  );

  return { hostRef, tracker, history, suggestionsOn, sendInput };
}
