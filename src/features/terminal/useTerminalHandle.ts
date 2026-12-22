import {
  useCallback,
  useImperativeHandle,
  type ForwardedRef,
  type RefObject,
} from "react";
import type {
  TerminalInputHandle,
  TerminalKeyTarget,
} from "@/core/features/types";
import type { HostConnection } from "@/core/transport";
import { XTERM_FALLBACK } from "./fallback";
import type { TerminalViewApi } from "./TerminalView";
import type { XtermTerminalApi } from "./xterm/XtermTerminalView";

/** What the tab hands to the sessions screen and the key row. */
export function useTerminalHandle(
  ref: ForwardedRef<TerminalInputHandle>,
  {
    connRef,
    nativeRef,
    xtermRef,
    sendInput,
    keyTarget,
    isDialogOpen,
    openTmuxWindows,
    openLog,
    openSearch,
  }: {
    connRef: RefObject<HostConnection | null>;
    nativeRef: RefObject<TerminalViewApi | null>;
    xtermRef: RefObject<XtermTerminalApi | null>;
    sendInput: (data: string) => void;
    keyTarget: TerminalKeyTarget;
    isDialogOpen: boolean;
    openTmuxWindows: () => Promise<void>;
    openLog: () => void;
    openSearch: () => void;
  },
) {
  const runCommand = useCallback(
    (id: string) => {
      if (id === "tmux.windows") {
        void openTmuxWindows();
        return true;
      }
      if (id === "connection.log") {
        openLog();
        return true;
      }
      if (XTERM_FALLBACK) return false;
      if (id === "search") {
        openSearch();
        return true;
      }
      return false;
    },
    [openTmuxWindows, openLog, openSearch],
  );

  useImperativeHandle(
    ref,
    () => ({
      sendInput,
      sendKeySequence: XTERM_FALLBACK
        ? (data: string) => xtermRef.current?.sendKeySequence(data)
        : undefined,
      fit: () => {
        // The native view follows its own size.
        if (XTERM_FALLBACK) xtermRef.current?.fit();
        else nativeRef.current?.refit();
      },
      isDialogOpen: () => isDialogOpen,
      notifyBackgrounded: () => connRef.current?.notifyBackgrounded(),
      notifyForegrounded: () => connRef.current?.notifyForegrounded(),
      scrollToBottom: () => {
        if (XTERM_FALLBACK) xtermRef.current?.scrollToBottom();
        else nativeRef.current?.scrollToBottom();
      },
      isSelecting: () =>
        XTERM_FALLBACK ? (xtermRef.current?.isSelecting() ?? false) : false,
      keyTarget: () => (XTERM_FALLBACK ? null : keyTarget),
      command: runCommand,
      getCwd: () => connRef.current?.getCwd() ?? Promise.resolve(null),
      delay: () => connRef.current?.delay() ?? Promise.resolve(null),
    }),
    [
      isDialogOpen,
      sendInput,
      keyTarget,
      runCommand,
      connRef,
      nativeRef,
      xtermRef,
    ],
  );
}
