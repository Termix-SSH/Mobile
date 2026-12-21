import { View, ScrollView } from "react-native";
import { Spinner } from "@/ui/Spinner";
import { AlertIcon, SyncIcon } from "@/ui/icons";
import { Text, Button } from "@/ui";
import { ScreenHeader } from "@/components/Screen";
import { useThemeColor } from "@/contexts/ThemeContext";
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
  loadingLabel = "Connecting…",
  errorMessage,
  failure,
  emptyMessage = t("sessions.shared.sessionFrame.nothingToShow"),
  emptyIcon,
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
  emptyIcon?: React.ReactNode;
  onRetry?: () => void;
  logEntries?: ConnectionLogEntry[];
  isConnecting?: boolean;
  isConnected?: boolean;
  hasConnectionError?: boolean;
  onLogClear?: () => void;
  scroll?: boolean;
  children?: React.ReactNode;
}) {
  const color = useThemeColor();

  const Body: any = scroll ? ScrollView : View;
  const bodyProps = scroll
    ? { contentContainerStyle: { flexGrow: 1 } }
    : { className: "flex-1" };

  return (
    <View className="flex-1 bg-background">
      {title || headerActions ? (
        <ScreenHeader
          title={title}
          subtitle={subtitle}
          headerRight={headerActions}
        />
      ) : null}

      {toolbar ? (
        <View className="border-b border-border">{toolbar}</View>
      ) : null}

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
        <View className="flex-1 items-center justify-center gap-3">
          <Spinner captioned size="large" color={color("accent-brand")} />
          <Text className="text-sm text-muted-foreground">{loadingLabel}</Text>
        </View>
      ) : status === "error" && failure ? (
        <ConnectionError failure={failure} onRetry={onRetry} />
      ) : status === "error" ? (
        <View className="flex-1 items-center justify-center gap-3 px-8">
          <AlertIcon size={36} color={color("destructive")} />
          <Text className="text-center text-sm leading-5 text-muted-foreground">
            {errorMessage ||
              t("sessions.shared.sessionFrame.somethingWentWrong")}
          </Text>
          {onRetry ? (
            <Button
              variant="muted"
              size="sm"
              icon={<SyncIcon size={14} color={color("foreground")} />}
              onPress={onRetry}
            >
              {t("sessions.shared.sessionFrame.retry")}
            </Button>
          ) : null}
        </View>
      ) : status === "empty" ? (
        <View className="flex-1 items-center justify-center gap-3 px-8">
          {emptyIcon ?? (
            <AlertIcon size={32} color={color("muted-foreground")} />
          )}
          <Text className="text-center text-sm text-muted-foreground">
            {emptyMessage}
          </Text>
          {onRetry ? (
            <Button
              variant="ghost"
              size="sm"
              icon={<SyncIcon size={14} color={color("foreground")} />}
              onPress={onRetry}
            >
              {t("sessions.shared.sessionFrame.refresh")}
            </Button>
          ) : null}
        </View>
      ) : (
        <Body {...bodyProps}>{children}</Body>
      )}
    </View>
  );
}
