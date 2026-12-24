import { useEffect, useMemo, useRef, useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Screen } from "@/components/Screen";
import { MOBILE_DEFAULT_TERMINAL_CONFIG } from "@/constants/terminal-config";
import { useTerminalCustomization } from "@/contexts/TerminalCustomizationContext";
import { useTheme, useThemeColor } from "@/contexts/ThemeContext";
import type { Recording, RecordingIndex } from "@/core/api/modules/recordings";
import { toBase64 } from "@/core/db/bytes";
import { systemLogger } from "@/core/log/logger";
import { resolveTerminalSettings } from "@/features/terminal/settings";
import {
  Button,
  EmptyState,
  IconButton,
  LoadingState,
  Pane,
  SeekBar,
  Text,
  ToolDivider,
  ToolRow,
  ToolTab,
  useBottomInset,
} from "@/ui";
import { PauseIcon, PlayIcon } from "@/ui/icons";
import {
  WebView,
  webFill,
  type WebViewHandle,
  type WebViewMessageEvent,
} from "@/ui/web-view";
import { dateTime } from "@/utils/date-time";
import { useKeepScreenOn } from "@/utils/keep-screen-on";
import { LOCAL_PAGE_ORIGINS, stayOnLocalPage } from "@/utils/webview";
import { t } from "@/i18n";
import type {
  FromPage,
  PlayerState,
  ToPage,
} from "../../../scripts/recording-player/protocol";
import { useRecordingsClient } from "./client";
import { clock, typeName } from "./format";
import { loadPlayerPage } from "./player-page";
import { toUserMessage } from "@/core/errors";

const SPEEDS = [0.5, 1, 2, 4, 8];

const START: PlayerState = {
  position: 0,
  playing: false,
  seeking: true,
  ended: false,
  failed: false,
};

/** Plays one recording. The bytes come from the server as they are needed. */
export default function RecordingPlayer() {
  const router = useRouter();
  const client = useRecordingsClient();
  const color = useThemeColor();
  const bottom = useBottomInset();
  const { appTheme } = useTheme();
  const { config } = useTerminalCustomization();
  const id = Number(useLocalSearchParams<{ id?: string }>().id);
  const web = useRef<WebViewHandle>(null);
  const reads = useRef(new AbortController());
  const [opened, setOpened] = useState<{
    recording: Recording;
    index: RecordingIndex;
    page: string;
  } | null>(null);
  const [problem, setProblem] = useState("");
  const [unsupported, setUnsupported] = useState(false);
  const [state, setState] = useState(START);
  const [speed, setSpeed] = useState(1);
  const [skipIdle, setSkipIdle] = useState(true);
  const [attempt, setAttempt] = useState(0);
  useKeepScreenOn(state.playing);

  const look = useMemo(
    () =>
      resolveTerminalSettings(
        { ...MOBILE_DEFAULT_TERMINAL_CONFIG, ...config },
        undefined,
        appTheme,
      ),
    [config, appTheme],
  );
  const terminalColor = look.colors.background;
  const contentColor = color("content");

  useEffect(() => {
    if (!client) return;
    const requests = new AbortController();
    reads.current = requests;
    setOpened(null);
    setProblem("");
    setUnsupported(false);
    setState(START);
    void (async () => {
      try {
        const [recording, index] = await Promise.all([
          client.api.recordings.get(id),
          client.api.recordings.index(id),
        ]);
        if (recording.protocol === "rustdesk") {
          if (!requests.signal.aborted) setUnsupported(true);
          return;
        }
        const background =
          recording.format === "guacamole" ? contentColor : terminalColor;
        const page = await loadPlayerPage(recording.format, background);
        if (!requests.signal.aborted) setOpened({ recording, index, page });
      } catch (error) {
        if (requests.signal.aborted) return;
        setProblem(
          toUserMessage(error, t("sessionRecording.player.loadFailed")),
        );
      }
    })();
    return () => requests.abort();
    // A theme change must not start the recording over.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client, id, attempt]);

  const send = (message: ToPage) =>
    web.current?.injectJavaScript(
      `window.termixPlayer && window.termixPlayer(${JSON.stringify(message)}); true;`,
    );

  const onMessage = async (event: WebViewMessageEvent) => {
    let message: FromPage;
    try {
      message = JSON.parse(event.nativeEvent.data);
    } catch {
      return;
    }
    if (!opened) return;
    if (message.type === "ready") {
      send({
        type: "open",
        format: opened.recording.format,
        index: opened.index,
        speed,
        skipIdle,
        look: {
          fontFamily: "monospace",
          fontSize: look.fontSize,
          theme: { ...look.colors } as Record<string, string>,
        },
      });
    } else if (message.type === "read") {
      const { signal } = reads.current;
      const { start, end } = message;
      const data = await client!.api.recordings
        .read(id, start, end, signal)
        .then(toBase64)
        .catch((error) => {
          if (!signal.aborted) systemLogger.warn("Recording read", error);
          return null;
        });
      if (!signal.aborted) send({ type: "bytes", id: message.id, data });
    } else if (message.type === "state") {
      setState(message);
    } else if (message.type === "unsupported") {
      setUnsupported(true);
      setState(START);
    }
  };

  const seek = (position: number) => {
    const duration = opened?.index.durationMs ?? 0;
    const to = Math.min(duration, Math.max(0, position));
    // Shown right away, before the page answers.
    setState((old) => ({ ...old, position: to }));
    send({ type: "seek", position: to });
  };

  const recording = opened?.recording;
  const failed = problem || state.failed;
  const isText = recording?.format === "text";

  return (
    <Screen
      title={recording?.target ?? t("sessionRecording.title")}
      subtitle={
        recording
          ? `${typeName(recording.protocol)} | ${dateTime(recording.startedAt)}`
          : undefined
      }
      onBack={() => router.back()}
    >
      {unsupported ? (
        <View className="flex-1 justify-center">
          <EmptyState title={t("sessionRecording.player.rustdesk")} />
        </View>
      ) : failed ? (
        <View className="flex-1 justify-center">
          <EmptyState
            title={problem || t("sessionRecording.player.loadFailed")}
            action={
              <Button
                variant="normal"
                onPress={() => setAttempt((count) => count + 1)}
              >
                {t("sessionRecording.list.retry")}
              </Button>
            }
          />
        </View>
      ) : !opened ? (
        <View className="flex-1 justify-center">
          <LoadingState />
        </View>
      ) : (
        <>
          <WebView
            ref={web}
            originWhitelist={LOCAL_PAGE_ORIGINS}
            source={{ html: opened.page }}
            onMessage={(event: WebViewMessageEvent) => void onMessage(event)}
            onContentProcessDidTerminate={() => setAttempt((n) => n + 1)}
            onRenderProcessGone={() => setAttempt((n) => n + 1)}
            javaScriptEnabled
            domStorageEnabled={false}
            incognito
            cacheEnabled={false}
            allowFileAccess={false}
            allowsLinkPreview={false}
            setSupportMultipleWindows={false}
            // Two fingers zoom in on small text.
            setBuiltInZoomControls
            setDisplayZoomControls={false}
            bounces={false}
            overScrollMode="never"
            contentInsetAdjustmentBehavior="never"
            automaticallyAdjustContentInsets={false}
            onShouldStartLoadWithRequest={stayOnLocalPage}
            style={webFill(
              recording?.format === "guacamole" ? contentColor : terminalColor,
            )}
          />
          {isText ? null : (
            <Pane edge="top" style={{ paddingBottom: bottom }}>
              <View className="flex-row items-center gap-3 px-3">
                <Text className="text-small text-fg-dim">
                  {clock(state.position)}
                </Text>
                <SeekBar
                  position={state.position}
                  duration={opened.index.durationMs}
                  label={t("sessionRecording.player.position")}
                  format={clock}
                  onSeek={seek}
                />
                <Text className="text-small text-fg-dim">
                  {clock(opened.index.durationMs)}
                </Text>
              </View>
              <ToolRow
                edge="top"
                start={
                  <IconButton
                    icon={state.playing ? PauseIcon : PlayIcon}
                    label={t(
                      state.playing
                        ? "sessionRecording.player.pause"
                        : "sessionRecording.player.play",
                    )}
                    onPress={() =>
                      send({ type: state.playing ? "pause" : "play" })
                    }
                  />
                }
              >
                {SPEEDS.map((value) => (
                  <ToolTab
                    key={value}
                    label={`${value}x`}
                    spoken={t("sessionRecording.player.speed", { value })}
                    active={value === speed}
                    onPress={() => {
                      setSpeed(value);
                      send({ type: "speed", speed: value });
                    }}
                  />
                ))}
                <ToolDivider />
                <ToolTab
                  label={t("sessionRecording.player.skipIdle")}
                  active={skipIdle}
                  onPress={() => {
                    setSkipIdle(!skipIdle);
                    send({ type: "skipIdle", skipIdle: !skipIdle });
                  }}
                />
              </ToolRow>
            </Pane>
          )}
        </>
      )}
    </Screen>
  );
}
