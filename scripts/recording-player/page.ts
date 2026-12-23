// The page that plays a session recording. It runs in a web view with no
// network and asks the app for the bytes it needs. The playback code is a copy
// of core's (src/ui/features/session-recording/player). Build it with
// `npm run build:recording-player`.

import { chunkedSource } from "./byte-source";
import { DesktopStage } from "./desktop-stage";
import { desktopParser, parseTerminal, parseText } from "./frames";
import { Playback } from "./playback";
import type { FromPage, OpenRecording, ToPage } from "./protocol";
import { TerminalStage } from "./terminal-stage";

/** Every line of an old text recording can be scrolled to. */
const TEXT_LINES = 100_000;
const SCROLLBACK = 1000;

const bridge = window as unknown as {
  ReactNativeWebView?: { postMessage(message: string): void };
  termixPlayer?: (message: ToPage) => void;
};

const tell = (message: FromPage) =>
  bridge.ReactNativeWebView?.postMessage(JSON.stringify(message));

interface Waiting {
  resolve: (bytes: Uint8Array) => void;
  reject: (error: Error) => void;
}

const reads = new Map<number, Waiting>();
let lastRead = 0;

const readBytes = (start: number, end: number) =>
  new Promise<Uint8Array>((resolve, reject) => {
    const id = ++lastRead;
    reads.set(id, { resolve, reject });
    tell({ type: "read", id, start, end });
  });

function gotBytes(id: number, data: string | null): void {
  const read = reads.get(id);
  if (!read) return;
  reads.delete(id);
  if (data === null) {
    read.reject(new Error("The bytes could not be read"));
    return;
  }
  const text = atob(data);
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
  read.resolve(bytes);
}

function open(recording: OpenRecording): Playback<any> {
  const { format, index, look, speed, skipIdle } = recording;
  const room = document.getElementById("room")!;
  const source = chunkedSource(index.sizeBytes, readBytes);
  const isText = format !== "guacamole" && format !== "asciicast";
  let stage: TerminalStage | DesktopStage;
  if (format === "guacamole") {
    stage = new DesktopStage(room, () => tell({ type: "unsupported" }));
  } else {
    stage = new TerminalStage(room, {
      ...look,
      scrollback: isText ? TEXT_LINES : SCROLLBACK,
    });
  }
  const parse =
    format === "guacamole"
      ? desktopParser(index.startMs)
      : isText
        ? parseText
        : parseTerminal;
  const playback = new Playback<any>(source, index, parse as any, stage, {
    speed,
    skipIdle,
  });
  const fit = () =>
    stage.fit(window.innerWidth, window.innerHeight, format === "guacamole");
  fit();
  window.addEventListener("resize", fit);
  playback.subscribe(() => {
    const { position, playing, seeking, ended, failed } = playback.getState();
    tell({ type: "state", position, playing, seeking, ended, failed });
  });
  void playback.seek(0).then(() => {
    if (!isText) playback.play();
  });
  return playback;
}

let playback: Playback<any> | null = null;

bridge.termixPlayer = (message) => {
  switch (message.type) {
    case "open":
      playback ??= open(message);
      break;
    case "bytes":
      gotBytes(message.id, message.data);
      break;
    case "play":
      playback?.play();
      break;
    case "pause":
      playback?.pause();
      break;
    case "seek":
      void playback?.seek(message.position);
      break;
    case "speed":
      playback?.setSpeed(message.speed);
      break;
    case "skipIdle":
      playback?.setSkipIdle(message.skipIdle);
      break;
  }
};

tell({ type: "ready" });
