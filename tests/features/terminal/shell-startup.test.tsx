import { act, renderHook } from "@testing-library/react-native";
import { useRef } from "react";
import { useShellStartup } from "@/features/terminal/useShellStartup";
import type { TerminalConfig } from "@/types";

const conn = { exec: jest.fn(), sendNow: jest.fn() };

/** A phone connected shell on a host with Auto-Tmux and one tmux session. */
async function start(attached: number, config: Partial<TerminalConfig> = {}) {
  conn.exec.mockResolvedValue({
    exitCode: 0,
    stdout: `main|~|1|~|${attached}|~|1700000000\n`,
  });
  const hook = await renderHook(() =>
    useShellStartup({
      host: { id: 1 } as any,
      hostConfig: {
        terminalConfig: { autoTmux: true, ...config },
      } as any,
      config: {},
      repos: {} as any,
      hostRef: useRef({ id: 1 } as any),
      connRef: useRef(conn as any),
      transportRef: useRef("local" as const),
      xtermRef: useRef(null),
      nativeRef: useRef(null),
      resumeData: null,
      onResumeData: undefined,
      restored: false,
    }),
  );
  await act(async () => {
    await hook.result.current.runStartup();
    jest.runAllTimers();
  });
  return hook;
}

const typed = () => conn.sendNow.mock.calls.map(([line]) => line).join("");

beforeEach(() => {
  jest.useFakeTimers();
  conn.exec.mockReset();
  conn.sendNow.mockClear();
});
afterEach(() => jest.useRealTimers());

test("reattaches to the only session when nothing is showing it", async () => {
  const hook = await start(0);
  expect(hook.result.current.tmuxPick).toBeNull();
  expect(typed()).toContain("tmux attach");
});

test("asks when the only session is already open somewhere", async () => {
  const hook = await start(1);
  expect(hook.result.current.tmuxPick?.sessions).toHaveLength(1);
  expect(conn.sendNow).not.toHaveBeenCalled();
});

test("asks with one idle session when the host wants a choice", async () => {
  const hook = await start(0, { autoTmuxAskWhenOne: true });
  expect(hook.result.current.tmuxPick?.sessions).toHaveLength(1);
  expect(conn.sendNow).not.toHaveBeenCalled();
});
