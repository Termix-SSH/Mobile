import type { SessionTabStatus } from "@/core/features/types";
import type {
  ConnectionOrigin,
  ShellProtocol,
  TerminalHostConfig,
  TransportKind,
} from "@/core/transport";
import type { SSHHost, TerminalConfig } from "@/types";

export interface TerminalProps {
  host: SSHHost;
  hostConfig: TerminalHostConfig & { terminalConfig?: Partial<TerminalConfig> };
  /** Session tab type, for what it needs from the transport. */
  type: string;
  /** Overrides the host's saved origin for this tab. */
  origin?: ConnectionOrigin;
  /** Telnet instead of SSH. */
  protocol?: ShellProtocol;
  /** Telnet only: opens the host in the server's view instead. */
  onUseServer?: () => void;
  isVisible: boolean;
  title?: string;
  onClose?: () => void;
  onBackgroundColorChange?: (color: string) => void;
  /** Stable tab instance id (cross-device session tracking). */
  tabInstanceId?: string;
  /** Backend session id to attach to on first connect (reviving a tab). */
  initialSessionId?: string | null;
  /** Fired when the backend session id is created/attached/cleared. */
  onSessionIdChange?: (sessionId: string | null) => void;
  onTransportResolved?: (kind: TransportKind) => void;
  onTitle?: (title: string | null) => void;
  onMenu?: () => void;
  onShortcut?: (id: string) => void;
  /** Brought back after the app was closed: connects when first shown. */
  restored?: boolean;
  /** Saved tmux or screen session to reattach to. */
  resumeData?: Record<string, string> | null;
  onStatus?: (status: SessionTabStatus) => void;
  onResumeData?: (data: Record<string, string> | null) => void;
}
