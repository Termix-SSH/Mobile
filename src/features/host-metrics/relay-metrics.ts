import { useCallback, useEffect, useRef, useState } from "react";
import type { AccountClient } from "@/core/api/AccountClient";
import type { MetricPoint } from "@/core/data/types";
import { toUserMessage } from "@/core/errors";
import { usePoll } from "@/core/exec";
import { t } from "@/i18n";
import type { ServerMetrics } from "@/types";
import type { HistoryRange } from "./HistoryCard";
import {
  LIVE_MAX_ERRORS,
  LIVE_POLL_MS,
  LIVE_RETRY_MS,
  mergeLive,
  type LiveSample,
} from "./live";

/** What a metrics source hands the view. */
export interface MetricsFeed {
  metrics: ServerMetrics | null;
  status: "loading" | "ready" | "error";
  error: string;
  refresh: () => Promise<void>;
  retry: () => void;
  history: (range: HistoryRange) => Promise<MetricPoint[]>;
}

/** The server's collector: start it, keep a viewer alive, read its samples. */
export function useRelayMetrics(
  client: AccountClient | null,
  hostId: number,
): MetricsFeed {
  const [metrics, setMetrics] = useState<ServerMetrics | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const [error, setError] = useState("");
  const [run, setRun] = useState(0);
  /** Error from starting polling, surfaced only if no metrics ever arrive. */
  const startErrorRef = useRef<string | null>(null);
  const viewerRef = useRef<string | null>(null);
  const hasMetrics = useRef(false);

  const fetchMetrics = useCallback(async () => {
    if (!client) return;
    try {
      const data = await client.api.metrics.getServerMetricsById(hostId);
      if (data === null) {
        // Not ready yet. If starting failed outright it never will be.
        if (startErrorRef.current && !hasMetrics.current) {
          setError(startErrorRef.current);
          setStatus("error");
        }
        return;
      }
      startErrorRef.current = null;
      hasMetrics.current = true;
      setMetrics(data);
      setStatus("ready");
      setError("");
    } catch (e) {
      if (!hasMetrics.current) {
        setError(
          toUserMessage(e, t("hostMetrics.serverStats.failedToLoadMetrics")),
        );
        setStatus("error");
      }
    }
  }, [client, hostId]);

  useEffect(() => {
    if (!client) {
      setError(t("hostMetrics.serverStats.thisSessionHasNoServer"));
      setStatus("error");
      return;
    }
    const api = client.api.metrics;
    let left = false;
    let started = false;
    let viewer: string | undefined;

    const start = async () => {
      try {
        const res = await api.startMetricsPolling(hostId);
        viewer = res?.viewerSessionId;
        if (res?.requiresTOTP) {
          if (left) return;
          setError(t("hostMetrics.serverStats.twoFactorRequiredForThis"));
          setStatus("error");
          return;
        }
      } catch (e) {
        // The host may already be polling, so metrics can still arrive.
        if (!left) {
          startErrorRef.current = toUserMessage(
            e,
            t("hostMetrics.serverStats.failedToStartMetrics"),
          );
        }
      }
      if (left) return;
      if (!viewer) {
        viewer = (await api.registerMetricsViewer(hostId).catch(() => null))
          ?.viewerSessionId;
      }
      if (left) return;
      viewerRef.current = viewer ?? null;
      void fetchMetrics();
    };
    const stop = () => {
      if (viewer) void api.unregisterMetricsViewer(hostId, viewer);
      void api.stopMetricsPolling(hostId, viewer);
    };

    void start().then(() => {
      started = true;
      if (left) stop();
    });
    return () => {
      left = true;
      viewerRef.current = null;
      // A stop without the viewer's id pauses the host for everyone, so a
      // start still on its way is stopped when its answer is here.
      if (started) stop();
    };
  }, [client, hostId, run, fetchMetrics]);

  usePoll(
    async () => {
      await fetchMetrics();
      if (viewerRef.current) {
        void client?.api.metrics.sendMetricsHeartbeat(viewerRef.current);
      }
    },
    { intervalMs: 3000, enabled: status !== "error" },
  );

  const live = useLiveSample(client, hostId, status === "ready");

  return {
    metrics: mergeLive(metrics, live),
    status,
    error,
    refresh: fetchMetrics,
    retry: () => {
      setStatus("loading");
      setError("");
      startErrorRef.current = null;
      setRun((r) => r + 1);
    },
    history: async (range) => {
      if (!client) return [];
      const rows = await client.api.metrics.getMetricsHistory(hostId, range);
      return rows.map((r) => ({ ...r, rx: null, tx: null }));
    },
  };
}

/**
 * Polls the server's 1s live sample while metrics show, for per core CPU,
 * memory split, network rates and the live process list.
 */
function useLiveSample(
  client: AccountClient | null,
  hostId: number,
  active: boolean,
): LiveSample | null {
  const [live, setLive] = useState<LiveSample | null>(null);
  /** 0 stops it. */
  const [every, setEvery] = useState(LIVE_POLL_MS);
  const errors = useRef(0);
  usePoll(
    async (signal) => {
      try {
        const sample = (await client?.api.metrics.getLiveSample(
          hostId,
        )) as LiveSample | null;
        if (signal.aborted) return;
        // An older server has no live route.
        if (!sample) return setEvery(0);
        errors.current = 0;
        setLive(sample);
        setEvery(Math.max(LIVE_POLL_MS, (sample.minIntervalS ?? 0) * 1000));
      } catch (e) {
        if (signal.aborted) return;
        setLive(null);
        const code = (e as { code?: string })?.code;
        if (code === "LIVE_DISABLED" || ++errors.current >= LIVE_MAX_ERRORS) {
          setEvery(LIVE_RETRY_MS);
        }
      }
    },
    { intervalMs: every, enabled: active && !!client },
  );
  return live;
}
