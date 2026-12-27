import { act, renderHook } from "@testing-library/react-native";
import { AppState, type AppStateStatus } from "react-native";
import type { AccountClient } from "@/core/api/AccountClient";
import { useRelayMetrics } from "@/features/host-metrics/relay-metrics";

const metrics = {
  cpu: { percent: 5 },
  memory: {},
  disk: {},
  processes: {},
  lastChecked: "now",
};

function serverWith(over: Record<string, jest.Mock> = {}) {
  const api = {
    getServerMetricsById: jest.fn(async () => metrics),
    getLiveSample: jest.fn(async () => null),
    startMetricsPolling: jest.fn(async () => ({ viewerSessionId: "v1" })),
    stopMetricsPolling: jest.fn(async () => {}),
    registerMetricsViewer: jest.fn(async () => ({})),
    unregisterMetricsViewer: jest.fn(async () => {}),
    sendMetricsHeartbeat: jest.fn(async () => {}),
    ...over,
  };
  return { api, client: { api: { metrics: api } } as unknown as AccountClient };
}

beforeEach(() => {
  Object.defineProperty(AppState, "currentState", {
    value: "active",
    configurable: true,
  });
});

test("leaving before the start answers stops that viewer, not the host", async () => {
  let answer!: (value: object) => void;
  const { api, client } = serverWith({
    startMetricsPolling: jest.fn(() => new Promise((r) => (answer = r))),
  });
  const { unmount } = await renderHook(() => useRelayMetrics(client, 7));
  await unmount();
  expect(api.stopMetricsPolling).not.toHaveBeenCalled();
  await act(async () => answer({ viewerSessionId: "late" }));
  expect(api.unregisterMetricsViewer).toHaveBeenCalledWith(7, "late");
  expect(api.stopMetricsPolling).toHaveBeenCalledWith(7, "late");
  expect(api.registerMetricsViewer).not.toHaveBeenCalled();
});

test("leaving stops the viewer it started", async () => {
  const { api, client } = serverWith();
  const { result, unmount } = await renderHook(() =>
    useRelayMetrics(client, 7),
  );
  await act(async () => {});
  expect(result.current.status).toBe("ready");
  await unmount();
  expect(api.stopMetricsPolling).toHaveBeenCalledTimes(1);
  expect(api.stopMetricsPolling).toHaveBeenCalledWith(7, "v1");
});

test("live samples stop while the app is in the background", async () => {
  jest.useFakeTimers();
  const listeners: ((state: AppStateStatus) => void)[] = [];
  jest.spyOn(AppState, "addEventListener").mockImplementation((_type, fn) => {
    listeners.push(fn as (state: AppStateStatus) => void);
    return { remove: () => {} } as ReturnType<typeof AppState.addEventListener>;
  });
  try {
    const { api, client } = serverWith({
      getLiveSample: jest.fn(async () => ({
        cpu: 9,
        cores: [],
        coreIds: [],
        net: [],
        procs: [],
        memTotalKb: 0,
      })),
    });
    const { unmount } = await renderHook(() => useRelayMetrics(client, 7));
    await act(async () => {});
    for (let i = 0; i < 2; i++) {
      await act(async () => void jest.advanceTimersByTime(2000));
    }
    const seen = api.getLiveSample.mock.calls.length;
    expect(seen).toBeGreaterThan(1);
    await act(async () => listeners.forEach((fn) => fn("background")));
    await act(async () => void jest.advanceTimersByTime(20_000));
    expect(api.getLiveSample).toHaveBeenCalledTimes(seen);
    await unmount();
  } finally {
    jest.useRealTimers();
  }
});
