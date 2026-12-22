import React, { useEffect, useRef } from "react";
import type { TerminalSession } from "@/contexts/TerminalSessionsContext";
import { sessionHandles } from "@/core/sessions/handles";

/**
 * Tab handles by session id. Tabs with "terminal-input" hand out a
 * TerminalHandle. Tool tabs hand out other handles, so call terminal methods
 * with ?.().
 */
export type TabRefs = React.MutableRefObject<
  Record<string, React.RefObject<any>>
>;

export function useTabRefs(sessions: TerminalSession[]) {
  const tabRefs: TabRefs = useRef<Record<string, React.RefObject<any>>>({});
  const refFor = (id: string) => (tabRefs.current[id] ??= React.createRef());

  useEffect(() => {
    const next: Record<string, React.RefObject<any>> = {};
    for (const s of sessions) {
      next[s.id] = refFor(s.id);
    }
    tabRefs.current = next;
    const offs = sessions.map((s) =>
      sessionHandles.register(
        s.id,
        () => tabRefs.current[s.id]?.current ?? null,
      ),
    );
    return () => offs.forEach((off) => off());
  }, [sessions]);

  return { tabRefs, refFor };
}
