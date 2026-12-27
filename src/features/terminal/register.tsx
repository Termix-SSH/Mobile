import { forwardRef } from "react";
import {
  CommandPaletteIcon,
  StackIcon,
  LogIcon,
  HistoryIcon,
  SearchIcon,
  TerminalIcon,
} from "@/ui/icons";
import type { FeatureDef, SessionTabProps } from "@/core/features/types";
import { isSshHost, toTerminalHostConfig } from "@/utils/hosts";
import { Terminal, type TerminalHandle } from "./Terminal";
import HistoryBar from "./history/HistoryBar";
import { hostTerminalEditor } from "./HostTerminalTab";
import { HostKeyRowsView } from "./keys/HostKeyRowsView";
import KeyRowBar from "./keys/KeyRowBar";
import BottomToolbar from "./keyboard/BottomToolbar";
import { t } from "@/i18n";

const TerminalTab = forwardRef<TerminalHandle, SessionTabProps>(
  (
    {
      session,
      isVisible,
      onClose,
      onBackendSessionId,
      onTransportResolved,
      onBackgroundColorChange,
      onTitle,
      onMenu,
      onShortcut,
      onStatus,
      onResumeData,
    },
    ref,
  ) => (
    <Terminal
      ref={ref}
      host={session.host}
      hostConfig={toTerminalHostConfig(session.host)}
      type={session.type}
      origin={session.origin}
      onTransportResolved={onTransportResolved}
      isVisible={isVisible}
      title={session.title}
      tabInstanceId={session.instanceId}
      initialSessionId={session.restoredSessionId}
      onSessionIdChange={onBackendSessionId}
      onClose={onClose}
      onBackgroundColorChange={onBackgroundColorChange}
      onTitle={onTitle}
      onMenu={onMenu}
      onShortcut={onShortcut}
      restored={session.restored}
      resumeData={session.resumeData}
      onStatus={onStatus}
      onResumeData={onResumeData}
    />
  ),
);
TerminalTab.displayName = "TerminalTab";

export const terminalFeature: FeatureDef = {
  id: "terminal",
  plugins: ["ssh-terminal"],
  title: t("terminal.register.terminal"),
  source: "native",
  requires: { plugin: "ssh-terminal" },
  // This device opens SSH itself through modules/termix-ssh.
  availableOn: ["local", "server"],
  sessionTabs: [
    {
      type: "terminal",
      icon: TerminalIcon,
      titleSuffix: () => "",
      shortLabel: () => "SSH",
      needs: ["shell"],
      serverTabTypes: ["terminal"],
      toServerTabType: () => "terminal",
      capabilities: ["terminal-input"],
      component: TerminalTab,
      inputChrome: { keyRow: KeyRowBar, keyPanel: BottomToolbar },
    },
  ],
  hostActions: [
    {
      id: "terminal.open",
      label: t("terminal.register.terminal"),
      icon: TerminalIcon,
      group: "connect",
      order: 10,
      isAvailable: (host) => isSshHost(host) && host.enableTerminal !== false,
      run: (_host, ctx) => ctx.openSession("terminal"),
    },
  ],
  hostToggles: [
    {
      key: "enableTerminal",
      label: t("terminal.register.terminal"),
      group: "feature",
      order: 10,
      defaultOn: true,
    },
  ],
  hostEditorSections: [
    {
      id: "terminal",
      label: t("terminal.register.terminalAndKeepalive"),
      group: "ssh",
      order: 10,
      toggle: "enableTerminal",
      editor: hostTerminalEditor,
    },
  ],
  hostBadges: [
    {
      label: "TERM",
      order: 20,
      show: (host, ssh) => ssh && !!host.enableTerminal,
    },
  ],
  hostFilters: [
    {
      group: "features",
      value: "terminal",
      label: t("terminal.register.terminal"),
      order: 10,
      matches: (host) => host.enableTerminal !== false,
    },
  ],
  sideLists: [
    {
      id: "history",
      label: t("terminal.register.history"),
      icon: HistoryIcon,
      order: 20,
      component: HistoryBar,
    },
  ],
  sessionMenuItems: [
    {
      id: "terminal.find",
      label: t("terminal.register.find"),
      icon: SearchIcon,
      order: 10,
      // Find needs the native terminal.
      isAvailable: ({ session, handle }) =>
        session.type === "terminal" && !!handle?.keyTarget?.(),
      run: ({ handle }) => handle?.command?.("search"),
    },
    {
      id: "terminal.tmuxWindows",
      label: t("terminal.register.tmuxWindows"),
      icon: StackIcon,
      order: 20,
      isAvailable: ({ session }) => session.type === "terminal",
      run: ({ handle }) => handle?.command?.("tmux.windows"),
    },
    {
      id: "terminal.connectionLog",
      label: t("terminal.register.connectionLog"),
      icon: LogIcon,
      order: 25,
      isAvailable: ({ session }) => session.type === "terminal",
      run: ({ handle }) => handle?.command?.("connection.log"),
    },
    {
      id: "terminal.keyRows",
      label: t("terminal.register.keyRowsForThisHost"),
      icon: CommandPaletteIcon,
      order: 30,
      isAvailable: ({ session }) => session.type === "terminal",
      view: HostKeyRowsView,
    },
  ],
  capabilities: ["host.quickConnect"],
};
