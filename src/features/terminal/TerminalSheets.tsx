import type { RefObject } from "react";
import type { HostConnection, TerminalHostConfig } from "@/core/transport";
import type { AgentSignQuestion } from "@/core/transport/types";
import { ConnectionPrompts } from "@/screens/sessions/shared/ConnectionPrompts";
import { AgentKeySheet } from "./AgentKeySheet";
import { ConnectionLogSheet } from "./ConnectionLogSheet";
import { PasswordFillSheet } from "./PasswordFillSheet";
import { selectWindowKeys } from "./tmux/tmux";
import { TmuxPickerSheet, TmuxWindowsSheet } from "./tmux/TmuxSheets";
import type { useTmuxWindows } from "./tmux/useTmuxWindows";
import type { useConnectionLogText } from "./useConnectionLogText";
import type { usePasswordFill } from "./usePasswordFill";
import type { useShellStartup } from "./useShellStartup";

/** Everything a terminal tab asks or shows over itself. */
export function TerminalSheets({
  hostConfig,
  isVisible,
  conn,
  state,
  connRef,
  startup,
  windows,
  tmuxPrefix,
  passwordFill,
  connectionLog,
  agentQuestion,
}: {
  hostConfig: TerminalHostConfig;
  isVisible: boolean;
  conn: HostConnection;
  state: React.ComponentProps<typeof ConnectionPrompts>["state"];
  connRef: RefObject<HostConnection | null>;
  startup: ReturnType<typeof useShellStartup>;
  windows: ReturnType<typeof useTmuxWindows>;
  tmuxPrefix: string;
  passwordFill: ReturnType<typeof usePasswordFill>;
  connectionLog: ReturnType<typeof useConnectionLogText>;
  agentQuestion: AgentSignQuestion | null;
}) {
  const { tmuxPick, onTmuxPick } = startup;
  const { tmuxWindows, setTmuxWindows } = windows;
  return (
    <>
      <TmuxPickerSheet
        sessions={tmuxPick?.sessions ?? null}
        allowPlain={!tmuxPick?.relay}
        onPick={onTmuxPick}
      />
      <TmuxWindowsSheet
        windows={tmuxWindows}
        onClose={() => setTmuxWindows(null)}
        onNew={() => {
          setTmuxWindows(null);
          connRef.current?.sendInput(`${tmuxPrefix}c`);
        }}
        onPick={(w) => {
          setTmuxWindows(null);
          connRef.current?.sendInput(tmuxPrefix + selectWindowKeys(w.index));
        }}
      />

      <PasswordFillSheet
        ask={passwordFill.fillAsk}
        hostName={hostConfig.name || hostConfig.ip}
        onChoose={passwordFill.onFillChoice}
      />

      <ConnectionLogSheet
        text={connectionLog.logText}
        onClose={() => connectionLog.setLogText(null)}
      />

      <AgentKeySheet
        question={agentQuestion}
        hostName={hostConfig.name || hostConfig.ip}
        isVisible={isVisible}
        onAnswer={(id, answer) => conn.answerAgent(id, answer)}
      />

      <ConnectionPrompts
        conn={conn}
        state={state}
        visible={isVisible}
        hostInfo={{
          name: hostConfig.name,
          ip: hostConfig.ip,
          port: hostConfig.port,
          username: hostConfig.username,
        }}
      />
    </>
  );
}
