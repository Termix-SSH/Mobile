import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type RefObject,
} from "react";
import { MOBILE_DEFAULT_TERMINAL_CONFIG } from "@/constants/terminal-config";
import type { useSessionRepositories } from "@/core/data/hooks";
import type {
  HostConnection,
  RelayTmuxSession,
  TerminalHostConfig,
  TransportKind,
} from "@/core/transport";
import { t } from "@/i18n";
import type { SSHHost, TerminalConfig } from "@/types";
import { showToast } from "@/utils/toast";
import { XTERM_FALLBACK } from "./fallback";
import {
  findStartupSnippet,
  startupLines,
  type StartupInput,
  type StartupLine,
} from "./startup";
import type { TerminalViewApi } from "./TerminalView";
import {
  findScreen,
  listScreensCommand,
  parseScreens,
  planScreen,
  screenAttachLine,
} from "./tmux/screen";
import {
  attachLine,
  listSessionsCommand,
  newSessionName,
  parseSessions,
  planTmuxAttach,
} from "./tmux/tmux";
import type { PickSession } from "./tmux/TmuxSheets";
import type { XtermTerminalApi } from "./xterm/XtermTerminalView";

/**
 * What a new shell is given: the startup lines, and tmux or screen, again after
 * a reconnect.
 */
export function useShellStartup({
  host,
  hostConfig,
  config,
  repos,
  hostRef,
  connRef,
  transportRef,
  xtermRef,
  nativeRef,
  resumeData,
  onResumeData,
  restored,
}: {
  host: SSHHost;
  hostConfig: TerminalHostConfig & { terminalConfig?: Partial<TerminalConfig> };
  config: Partial<TerminalConfig>;
  repos: ReturnType<typeof useSessionRepositories>;
  hostRef: RefObject<SSHHost>;
  connRef: RefObject<HostConnection | null>;
  transportRef: RefObject<TransportKind | null>;
  xtermRef: RefObject<XtermTerminalApi | null>;
  nativeRef: RefObject<TerminalViewApi | null>;
  resumeData: Record<string, string> | null | undefined;
  onResumeData: ((data: Record<string, string> | null) => void) | undefined;
  restored: boolean | undefined;
}) {
  // Startup lines wait for the shell's first output, so they land at a prompt.
  // After a reconnect the new shell first tries to get back to tmux or screen.
  const startupPending = useRef<"fresh" | "resume" | null>(null);
  const handlePostConnectionSetup = useCallback(
    ({ resumed }: { resumed: boolean }) => {
      startupPending.current = resumed ? "resume" : "fresh";
    },
    [],
  );
  // tmux: sessions to pick from, and the one this tab attached to.
  const [tmuxPick, setTmuxPick] = useState<{
    sessions: PickSession[];
    relay: boolean;
  } | null>(null);
  const tmuxSessionRef = useRef<string | null>(resumeData?.tmux ?? null);
  const screenSessionRef = useRef<string | null>(resumeData?.screen ?? null);
  const startupBase = useRef<StartupInput | null>(null);
  const onResumeDataRef = useRef(onResumeData);
  onResumeDataRef.current = onResumeData;
  const rememberSession = useCallback(
    (kind: "tmux" | "screen" | null, name: string | null) => {
      tmuxSessionRef.current = kind === "tmux" ? name : null;
      screenSessionRef.current = kind === "screen" ? name : null;
      onResumeDataRef.current?.(kind && name ? { [kind]: name } : null);
    },
    [],
  );

  // Startup lines skip the typed input queue, which may wait on the user.
  const typeLines = useCallback((lines: StartupLine[]) => {
    let at = 0;
    for (const line of lines) {
      setTimeout(() => connRef.current?.sendNow(`${line.text}\r`), at);
      at += line.waitAfterMs ?? 100;
    }
  }, []);

  // A dim line written into the view only, never sent to the host.
  const writeNote = useCallback((text: string) => {
    const line = `\r\n\x1b[2m${text}\x1b[0m\r\n`;
    if (XTERM_FALLBACK) xtermRef.current?.write(line);
    else nativeRef.current?.write(line);
  }, []);

  const attachLocalTmux = useCallback(
    (name: string | null) => {
      const base = startupBase.current;
      if (!base) return;
      if (name === null) {
        typeLines(startupLines(base));
        return;
      }
      const fresh = name === "";
      const target = fresh
        ? newSessionName(String(hostRef.current.syncId ?? hostRef.current.id))
        : name;
      rememberSession("tmux", target);
      typeLines(
        startupLines({
          ...base,
          tmux: { line: attachLine(target, fresh), fresh },
        }),
      );
    },
    [typeLines, rememberSession],
  );

  /** No tmux on the host: GNU screen, when it has that. */
  const attachLocalScreen = useCallback(async (): Promise<boolean> => {
    const base = startupBase.current;
    if (!base) return false;
    const found = await connRef.current
      ?.exec(listScreensCommand(), 10)
      .catch(() => null);
    if (!found || found.exitCode === 127) return false;
    const plan = planScreen(
      parseScreens(found.stdout),
      newSessionName(String(hostRef.current.syncId ?? hostRef.current.id)),
    );
    rememberSession("screen", plan.target);
    typeLines(
      startupLines({
        ...base,
        tmux: {
          line: screenAttachLine(plan.target, plan.create),
          fresh: plan.create,
        },
      }),
    );
    return true;
  }, [typeLines, rememberSession]);

  const runStartup = useCallback(async () => {
    const terminalConfig: Partial<TerminalConfig> = {
      ...MOBILE_DEFAULT_TERMINAL_CONFIG,
      ...config,
      ...hostConfig.terminalConfig,
    };
    let snippet = null;
    if (terminalConfig.startupSnippetId != null) {
      snippet = findStartupSnippet(
        await repos.snippets.list().catch(() => []),
        terminalConfig.startupSnippetId,
      );
    }
    const base: StartupInput = {
      transport: transportRef.current,
      sshOptions: host.sshOptions,
      legacyEnv: terminalConfig.environmentVariables,
      snippet,
      host: {
        ip: hostConfig.ip,
        username: hostConfig.username,
        port: hostConfig.port,
        name: hostConfig.name,
      },
      mosh: terminalConfig.autoMosh ? terminalConfig.moshCommand : null,
    };
    startupBase.current = base;
    // A relay shell's tmux is the server's; a phone shell checks itself.
    if (terminalConfig.autoTmux && transportRef.current === "local") {
      const found = await connRef.current
        ?.exec(listSessionsCommand(), 10)
        .catch(() => null);
      if (found?.exitCode === 127) {
        if (await attachLocalScreen()) return;
        showToast.info("tmux is not installed on this host");
      } else if (found) {
        const sessions = parseSessions(found.stdout);
        const plan = planTmuxAttach(
          sessions,
          terminalConfig.autoTmuxAskWhenOne,
        );
        if (plan === "pick") {
          setTmuxPick({ sessions, relay: false });
          return;
        }
        attachLocalTmux(plan === "create" ? "" : sessions[0].name);
        return;
      }
    }
    typeLines(startupLines(base));
  }, [
    config,
    hostConfig,
    host.sshOptions,
    repos,
    attachLocalTmux,
    attachLocalScreen,
    typeLines,
  ]);

  // After a reconnect: back into the same tmux or screen session when it
  // is still there, else say the old shell is gone and start fresh.
  const restoredFirst = useRef(!!restored);
  const resumeShell = useCallback(async () => {
    const conn = connRef.current;
    if (!conn) return;
    const local = transportRef.current === "local";
    const tmuxName = tmuxSessionRef.current;
    const screenName = screenSessionRef.current;
    if (local && tmuxName) {
      const found = await conn
        .exec(listSessionsCommand(), 10)
        .catch(() => null);
      if (
        found?.exitCode === 0 &&
        parseSessions(found.stdout).some((x) => x.name === tmuxName)
      ) {
        conn.sendNow(`${attachLine(tmuxName, false)}\r`);
        writeNote(t("terminal.backInTmuxSession", { tmuxName }));
        restoredFirst.current = false;
        setTimeout(() => connRef.current?.flushInput(), 800);
        return;
      }
    }
    if (local && screenName) {
      const found = await conn.exec(listScreensCommand(), 10).catch(() => null);
      const match = found
        ? findScreen(parseScreens(found.stdout), screenName)
        : undefined;
      if (found?.exitCode === 0 && match) {
        conn.sendNow(`${screenAttachLine(match.id, false)}\r`);
        writeNote(t("terminal.backInScreenSession", { name: match.name }));
        restoredFirst.current = false;
        setTimeout(() => connRef.current?.flushInput(), 800);
        return;
      }
    }
    writeNote(
      !local
        ? t("terminal.theServerSessionEndedThis")
        : restoredFirst.current
          ? t("terminal.termixWasClosedSoThe")
          : t("terminal.theConnectionDroppedAndThe"),
    );
    restoredFirst.current = false;
    rememberSession(null, null);
    await runStartup();
  }, [writeNote, rememberSession, runStartup]);

  const onTmuxPick = useCallback(
    (name: string | null) => {
      const pick = tmuxPick;
      setTmuxPick(null);
      if (!pick) return;
      if (pick.relay) {
        if (name) tmuxSessionRef.current = name;
        connRef.current?.attachTmux(name ?? "");
      } else {
        attachLocalTmux(name);
      }
    },
    [tmuxPick, attachLocalTmux],
  );

  /** The server's tmux, listed by it. */
  const offerRelaySessions = useCallback((sessions: RelayTmuxSession[]) => {
    setTmuxPick({
      relay: true,
      sessions: sessions.map((s) => ({
        name: s.name,
        windows: s.windows,
        attached: s.attachedClients,
        activity: s.lastActivity,
      })),
    });
  }, []);

  return {
    startupPending,
    handlePostConnectionSetup,
    tmuxSessionRef,
    tmuxPick,
    onTmuxPick,
    offerRelaySessions,
    runStartup,
    resumeShell,
  };
}

/** Runs them once the new shell has shown its first output. */
export function useStartupOnOutput(
  hasOutput: boolean,
  {
    startupPending,
    runStartup,
    resumeShell,
  }: ReturnType<typeof useShellStartup>,
) {
  const runStartupRef = useRef(runStartup);
  runStartupRef.current = runStartup;
  const resumeShellRef = useRef(resumeShell);
  resumeShellRef.current = resumeShell;
  useEffect(() => {
    const kind = startupPending.current;
    if (!hasOutput || !kind) return;
    startupPending.current = null;
    const timer = setTimeout(
      () =>
        void (kind === "resume"
          ? resumeShellRef.current()
          : runStartupRef.current()),
      300,
    );
    return () => clearTimeout(timer);
  }, [hasOutput]);
}
