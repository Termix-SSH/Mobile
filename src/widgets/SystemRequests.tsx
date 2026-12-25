import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { useRootNavigationState } from "expo-router";
import {
  addSystemRequestListener,
  finishSystemRequest,
  takeSystemRequests,
  type SystemRequest,
} from "@/modules/termix-widgets";
import { useAppContext } from "@/contexts/AppContext";
import { useAppLock } from "@/contexts/AppLockContext";
import { useRepositories } from "@/core/data/hooks";
import { accountBackend, runOnHost } from "@/features/snippets/run-hosts";
import { hasSnippetInputs } from "@/features/snippets/variables";
import type { Snippet, SSHHost } from "@/types";
import { Sheet, SheetBody, SheetRow, Text } from "@/ui";
import { toast } from "@/utils/toast";
import { t } from "@/i18n";
import {
  allowSnippet,
  isSnippetAllowed,
  loadSystemPreferences,
} from "./system-preferences";
import { buildWidgetLink } from "./types";
import { openWidgetLink } from "./useWidgetDeepLink";

/** The shortcut that asked has given up by then. */
export const REQUEST_LIFE_MS = 2 * 60_000;

type Answer = "once" | "always" | "no";

interface Question {
  snippet: Snippet;
  host: SSHHost;
  settle: (answer: Answer) => void;
}

const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

/**
 * Does what Shortcuts, Siri, Control Center and the phone's search ask. A host
 * opens like from a widget. A snippet waits for App Lock, asks first unless it
 * was allowed, and its output goes back to the shortcut.
 */
export function SystemRequests() {
  const { isAuthenticated, authFlowVisible, welcomeVisible } = useAppContext();
  const { open, enabled, locked } = useAppLock();
  const started = Boolean(useRootNavigationState()?.key);
  const shut = !isAuthenticated || (enabled && locked);
  const ready = started && open && !shut && !authFlowVisible && !welcomeVisible;
  const repos = useRepositories();
  const [runs, setRuns] = useState<SystemRequest[]>([]);
  const [question, setQuestion] = useState<Question | null>(null);
  const busy = useRef(false);

  useEffect(() => {
    const take = () => {
      const fresh = takeSystemRequests().filter(
        (r) => Date.now() - r.at < REQUEST_LIFE_MS,
      );
      for (const r of fresh) {
        if (r.kind === "connect") openWidgetLink(buildWidgetLink(r.hostId));
      }
      const next = fresh.filter((r) => r.kind === "run");
      if (next.length) setRuns((prev) => [...prev, ...next]);
    };
    take();
    const stop = addSystemRequestListener(take);
    const appState = AppState.addEventListener("change", (state) => {
      if (state === "active") take();
    });
    return () => {
      stop();
      appState.remove();
    };
  }, []);

  const run = useCallback(
    async (request: SystemRequest) => {
      const refuse = (error: string) => {
        finishSystemRequest(request.id, { ok: false, output: "", error });
        toast.error(error);
      };
      const [snippet, hosts] = await Promise.all([
        repos.snippets.get(request.snippetId ?? 0),
        repos.hosts.list(),
      ]);
      const host = hosts.find((h) => h.id === request.hostId);
      if (!snippet) {
        refuse(t("widgets.useWidgetDeepLink.thatSnippetNoLongerExists"));
        return;
      }
      if (!host) {
        refuse(t("widgets.useWidgetDeepLink.thatHostNoLongerExists"));
        return;
      }
      if (hasSnippetInputs(snippet.content ?? "")) {
        refuse(t("widgets.systemRequests.asksForValues"));
        return;
      }
      if (!isSnippetAllowed(await loadSystemPreferences(), snippet)) {
        const answer = await new Promise<Answer>((settle) =>
          setQuestion({ snippet, host, settle }),
        );
        setQuestion(null);
        if (answer === "no") {
          finishSystemRequest(request.id, {
            ok: false,
            output: "",
            error: t("widgets.systemRequests.notAllowed"),
          });
          return;
        }
        if (answer === "always") await allowSnippet(snippet, true);
      }
      const result = await runOnHost(accountBackend(null), snippet, host);
      finishSystemRequest(request.id, {
        ok: result.ok,
        output: result.output,
        error: result.error,
      });
      const names = { name: snippet.name, name2: host.name || host.ip };
      if (result.ok) toast.success(t("widgets.runSnippetSheet.ranOn", names));
      else toast.error(t("widgets.runSnippetSheet.failedOn", names));
    },
    [repos],
  );

  // One at a time, and none before the app is unlocked.
  useEffect(() => {
    if (!ready || busy.current || !runs.length) return;
    const [request] = runs;
    busy.current = true;
    const done = () => {
      busy.current = false;
      setRuns((prev) => prev.filter((r) => r !== request));
    };
    if (Date.now() - request.at >= REQUEST_LIFE_MS) {
      done();
      return;
    }
    void run(request)
      .catch((error) =>
        finishSystemRequest(request.id, {
          ok: false,
          output: "",
          error: messageOf(error),
        }),
      )
      .finally(done);
  }, [ready, runs, run]);

  // Locking the app takes an open question away unanswered.
  useEffect(() => {
    if (shut) question?.settle("no");
  }, [shut, question]);

  const hostName = question ? question.host.name || question.host.ip : "";
  return (
    <Sheet
      visible={question !== null}
      onClose={() => question?.settle("no")}
      scroll
      title={t("widgets.systemRequests.title", {
        name: question?.snippet.name ?? "",
      })}
      description={t("widgets.systemRequests.description", { host: hostName })}
    >
      <SheetBody>
        <Text className="font-mono text-small text-fg-dim">
          {(question?.snippet.content ?? "").trim()}
        </Text>
      </SheetBody>
      <SheetRow
        label={t("widgets.systemRequests.runOnce")}
        onPress={() => question?.settle("once")}
      />
      <SheetRow
        label={t("widgets.systemRequests.always")}
        description={t("widgets.systemRequests.alwaysHint")}
        onPress={() => question?.settle("always")}
      />
      <SheetRow
        label={t("widgets.systemRequests.dontRun")}
        onPress={() => question?.settle("no")}
      />
    </Sheet>
  );
}
