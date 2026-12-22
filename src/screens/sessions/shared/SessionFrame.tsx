import { View, ScrollView } from "react-native";
import { AlertIcon, SyncIcon, type IconComponent } from "@/ui/icons";
import { Button, EmptyState, LoadingState, Pane, Surface } from "@/ui";
import { ScreenHeader } from "@/components/Screen";
import { ConnectionLog } from "./useConnectionLog";
import { ConnectionError } from "./ConnectionError";
import type { ConnectFailure } from "@/core/transport";
import type { ConnectionLogEntry } from "@/types";
import { t } from "@/i18n";

export type SessionFrameStatus = "loading" | "ready" | "error" | "empty";

/**
 * SessionFrame - the standard chrome shared by every session type (file
 * manager, docker, stats, tunnel). Renders an optional header (title/subtitle +
 * trailing actions), a connection-log panel, and centralized loading / error /
 * empty states so each session type doesn't reinvent them.
 *
 * The terminal and remote-desktop canvases are full-bleed and manage their own
 * chrome, so they don't use this.
 */
export function SessionFrame({
  title,
  subtitle,
  headerActions,
  toolbar,
  status = "ready",
  loadingLabel = t("sessions.shared.execGate.connecting"),
  errorMessage,
  failure,
  emptyMessage = t("sessions.shared.sessionFrame.nothingToShow"),
  emptyIcon,
  emptyAction,
  onRetry,
  logEntries,
  isConnecting,
  isConnected,
  hasConnectionError,
  onLogClear,
  scroll = false,
  children,
}: {
  title?: string;
  subtitle?: string;
  headerActions?: React.ReactNode;
  toolbar?: React.ReactNode;
  status?: SessionFrameStatus;
  loadingLabel?: string;
  errorMessage?: string;
  /** A failed connection; shown with what to try instead of a bare message. */
  failure?: ConnectFailure | null;
  emptyMessage?: string;
  emptyIcon?: IconComponent;
  /** In place of Refresh, for an empty state with a way out. */
  emptyAction?: React.ReactNode;
  onRetry?: () => void;
  logEntries?: ConnectionLogEntry[];
  isConnecting?: boolean;
  isConnected?: boolean;
  hasConnectionError?: boolean;
  onLogClear?: () => void;
  scroll?: boolean;
  children?: React.ReactNode;
}) {
  const Body: any = scroll ? ScrollView : View;
  const bodyProps = scroll
    ? { contentContainerStyle: { flexGrow: 1 } }
    : { className: "flex-1" };

  return (
    <Surface className="flex-1">
      {title || headerActions ? (
        <ScreenHeader
          title={title}
          subtitle={subtitle}
          headerRight={headerActions}
        />
      ) : null}

      {toolbar ? <Pane edge="bottom">{toolbar}</Pane> : null}

      {/* Connection log overlay - covers the frame while connecting/errored */}
      {logEntries !== undefined && onLogClear !== undefined ? (
        <ConnectionLog
          entries={logEntries}
          isConnecting={isConnecting ?? false}
          isConnected={isConnected ?? false}
          hasConnectionError={hasConnectionError ?? false}
          onClear={onLogClear}
        />
      ) : null}

      {/* Suppress the loading spinner when the log overlay is covering the screen */}
      {status === "loading" &&
      !(logEntries && logEntries.length > 0 && !isConnected) ? (
        <LoadingState className="flex-1" label={loadingLabel} />
      ) : status === "error" && failure ? (
        <ConnectionError failure={failure} onRetry={onRetry} />
      ) : status === "error" ? (
        <EmptyState
          className="flex-1"
          icon={AlertIcon}
          title={
            errorMessage || t("sessions.shared.sessionFrame.somethingWentWrong")
          }
          action={
            onRetry ? (
              <Button icon={<SyncIcon />} onPress={onRetry}>
                {t("sessions.shared.sessionFrame.retry")}
              </Button>
            ) : undefined
          }
        />
      ) : status === "empty" ? (
        <EmptyState
          className="flex-1"
          icon={emptyIcon}
          title={emptyMessage}
          action={
            emptyAction ? (
              emptyAction
            ) : onRetry ? (
              <Button variant="normal" icon={<SyncIcon />} onPress={onRetry}>
                {t("sessions.shared.sessionFrame.refresh")}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <Body {...bodyProps}>{children}</Body>
      )}
    </Surface>
  );
}
