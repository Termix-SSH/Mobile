import { useCallback, useEffect, useRef, useState } from "react";
import type {
  SessionType,
  TerminalSession,
} from "@/contexts/TerminalSessionsContext";
import { accounts } from "@/core/accounts";
import { features } from "@/core/features";

/** Panels beside a tab (tablets), by session id. */
export function useCompanions({
  sessions,
  isTablet,
  addSession,
}: {
  sessions: TerminalSession[];
  isTablet: boolean;
  addSession: (
    host: TerminalSession["host"],
    type: SessionType,
    opts: {
      accountId: string;
      origin: TerminalSession["origin"];
      linkedSessionId: string;
    },
  ) => unknown;
}) {
  const [companionFor, setCompanionFor] = useState<Record<string, string>>({});
  const companionsOf = useCallback((session: TerminalSession | undefined) => {
    if (!session) return [];
    const ctx = {
      account: accounts.find(session.accountId) ?? accounts.active(),
      client: accounts.client(session.accountId),
    };
    return features.companionsFor(session.type, session.host, ctx);
  }, []);
  const seenForCompanions = useRef(new Set<string>());
  useEffect(() => {
    const opened: Record<string, string> = {};
    for (const s of sessions) {
      if (seenForCompanions.current.has(s.id)) continue;
      seenForCompanions.current.add(s.id);
      if (!isTablet || s.restored) continue;
      const auto = companionsOf(s).find((c) => c.layout?.().autoOpen);
      if (auto) opened[s.id] = auto.id;
    }
    if (Object.keys(opened).length) {
      setCompanionFor((prev) => ({ ...prev, ...opened }));
    }
  }, [sessions, isTablet, companionsOf]);
  const toggleCompanion = useCallback(
    (session: TerminalSession, companionId: string) => {
      if (!isTablet) {
        const def = companionsOf(session).find((c) => c.id === companionId);
        if (def?.phoneTabType) {
          addSession(session.host, def.phoneTabType, {
            accountId: session.accountId,
            origin: session.origin,
            linkedSessionId: session.id,
          });
        }
        return;
      }
      setCompanionFor((prev) => {
        const next = { ...prev };
        if (next[session.id] === companionId) delete next[session.id];
        else next[session.id] = companionId;
        return next;
      });
    },
    [isTablet, companionsOf, addSession],
  );

  return { companionFor, companionsOf, toggleCompanion };
}
