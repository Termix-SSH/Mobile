import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import {
  ChevronDownIcon,
  ChevronUpIcon,
  CopyIcon,
  InfoIcon,
  CheckCircleIcon,
  AlertIcon,
  XCircleIcon,
  type IconComponent,
} from "@/ui/icons";
import { SPACE } from "@/constants/tokens";
import { IconButton, Pane, Surface, Text } from "@/ui";
import { useThemeColor } from "@/contexts/ThemeContext";
import { toast } from "@/utils/toast";
import type {
  ConnectionLogEntry,
  ConnectionLogLevel,
  ConnectionLogPayload,
} from "@/types";
import { t } from "@/i18n";

let logSeq = 0;

/**
 * Connection-log state for a session. Mirrors the web `connection-log`: connect
 * endpoints return arrays of `{type, stage, message}` (sans id/timestamp); this
 * stamps each with an id/timestamp and exposes append/ingest/clear plus the
 * highest level seen (so the UI can auto-expand on error).
 */
export function useConnectionLog() {
  const [entries, setEntries] = useState<ConnectionLogEntry[]>([]);
  const highestLevelRef = useRef<ConnectionLogLevel>("info");

  const append = useCallback((payload: ConnectionLogPayload) => {
    const entry: ConnectionLogEntry = {
      ...payload,
      id: `log_${++logSeq}`,
      timestamp: Date.now(),
    };
    setEntries((prev) => [...prev, entry]);
    if (rank(payload.level) > rank(highestLevelRef.current)) {
      highestLevelRef.current = payload.level;
    }
  }, []);

  /**
   * Ingest a backend `connectionLogs` array (the `type` field maps to `level`).
   */
  const ingest = useCallback(
    (
      logs: {
        type?: string;
        level?: string;
        stage?: string;
        message: string;
      }[],
    ) => {
      for (const l of logs) {
        const level = (l.level || l.type || "info") as ConnectionLogLevel;
        append({ level, stage: l.stage, message: l.message });
      }
    },
    [append],
  );

  const clear = useCallback(() => {
    setEntries([]);
    highestLevelRef.current = "info";
  }, []);

  return {
    entries,
    append,
    ingest,
    clear,
    hasError: entries.some((e) => e.level === "error"),
  };
}

function rank(level: ConnectionLogLevel): number {
  switch (level) {
    case "error":
      return 3;
    case "warning":
      return 2;
    case "success":
      return 1;
    default:
      return 0;
  }
}

const LEVELS: Record<ConnectionLogLevel, { icon: IconComponent; ink: string }> =
  {
    info: { icon: InfoIcon, ink: "fg-dim" },
    success: { icon: CheckCircleIcon, ink: "ok" },
    warning: { icon: AlertIcon, ink: "warn" },
    error: { icon: XCircleIcon, ink: "error" },
  };

/**
 * The connection log over a tab: one row at the bottom while it connects, the
 * whole tab once it is opened or something failed. It clears itself after the
 * connection worked.
 */
export function ConnectionLog({
  entries,
  isConnecting,
  isConnected,
  hasConnectionError,
  onClear,
}: {
  entries: ConnectionLogEntry[];
  isConnecting: boolean;
  isConnected: boolean;
  hasConnectionError: boolean;
  /** Clears the log once connected. Left out, the log is kept. */
  onClear?: () => void;
}) {
  const color = useThemeColor();
  const [expanded, setExpanded] = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  const shouldShow =
    !isConnected && (isConnecting || hasConnectionError || entries.length > 0);

  // Auto-clear when successfully connected.
  useEffect(() => {
    if (isConnected && !hasConnectionError && !isConnecting) {
      onClear?.();
    }
  }, [isConnected, hasConnectionError, isConnecting, onClear]);

  // Auto-expand on error.
  useEffect(() => {
    if (hasConnectionError) {
      setExpanded(true);
    }
  }, [hasConnectionError]);

  // Auto-scroll to latest entry when expanded.
  useEffect(() => {
    if (expanded && entries.length > 0) {
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: false }), 50);
    }
  }, [entries, expanded]);

  if (!shouldShow) return null;

  const copyAll = async () => {
    const text = entries
      .map((e) => `[${e.level.toUpperCase()}] ${e.message}`)
      .join("\n");
    await Clipboard.setStringAsync(text);
    toast.success(t("sessions.shared.useConnectionLog.logsCopied"));
  };

  const full = expanded || hasConnectionError;
  const Arrow = expanded ? ChevronDownIcon : ChevronUpIcon;

  return (
    <View
      pointerEvents={full ? "auto" : "box-none"}
      className="justify-end"
      style={[StyleSheet.absoluteFill, { zIndex: 110 }]}
    >
      {full ? <Surface style={StyleSheet.absoluteFill} /> : null}
      <Pane
        edge={expanded ? undefined : "top"}
        className={expanded ? "flex-1" : ""}
      >
        <Pane
          edge={expanded ? "bottom" : undefined}
          className="min-h-touch flex-row items-center pr-1"
        >
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded }}
            disabled={hasConnectionError}
            onPress={() => setExpanded((v) => !v)}
            className="min-h-touch flex-1 flex-row items-center gap-2 pl-3"
          >
            <Arrow color={color("fg-dim")} />
            <Text className="flex-1 text-normal text-fg-dim">
              {t("sessions.shared.useConnectionLog.connectionLog", {
                count: entries.length,
              })}
            </Text>
          </Pressable>
          {entries.length > 0 ? (
            <IconButton
              icon={CopyIcon}
              label={t("sessions.shared.useConnectionLog.copyLog")}
              onPress={copyAll}
            />
          ) : null}
        </Pane>
        {expanded ? (
          <ScrollView
            ref={scrollRef}
            className="flex-1"
            contentContainerStyle={{ padding: SPACE[3], gap: SPACE[1] }}
          >
            {entries.length === 0 ? (
              <Text className="text-normal text-fg-dim">
                {isConnecting
                  ? t("sessions.shared.useConnectionLog.waitingForConnection")
                  : t("sessions.shared.useConnectionLog.noLogEntries")}
              </Text>
            ) : (
              entries.map((e) => {
                const { icon: Icon, ink } = LEVELS[e.level] ?? LEVELS.info;
                return (
                  <View key={e.id} className="flex-row items-start gap-2">
                    <Icon size={14} color={color(ink)} />
                    <Text
                      selectable
                      className="flex-1 font-mono text-small"
                      style={{ color: color(ink) }}
                    >
                      {e.message}
                    </Text>
                  </View>
                );
              })
            )}
          </ScrollView>
        ) : null}
      </Pane>
    </View>
  );
}
