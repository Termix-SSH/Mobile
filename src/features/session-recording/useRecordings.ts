import { useCallback, useEffect, useRef, useState } from "react";
import type { AccountClient } from "@/core/api/AccountClient";
import { ApiError } from "@/core/api/errors";
import type {
  Recording,
  RecordingFilters,
} from "@/core/api/modules/recordings";
import { errorText } from "@/features/operations/api";
import { t } from "@/i18n";

export type Scope = "everyone" | "mine";

/**
 * The recordings that match, a page at a time. The server says who may see
 * everyone's: asking without the right falls back to the person's own.
 */
export function useRecordings(
  client: AccountClient | null,
  filters: Omit<RecordingFilters, "everyone" | "offset"> | null,
  scope: Scope,
) {
  const [recordings, setRecordings] = useState<Recording[] | null>(null);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState("");
  const [mayAudit, setMayAudit] = useState<boolean | null>(null);
  const asked = useRef(0);
  const everyone = scope === "everyone" && mayAudit !== false;
  const key = JSON.stringify([filters, everyone]);

  const load = useCallback(
    async (offset: number) => {
      const [current, all] = JSON.parse(key) as [
        RecordingFilters | null,
        boolean,
      ];
      if (!client || !current) return;
      const turn = ++asked.current;
      try {
        const page = await client.api.recordings.list({
          ...current,
          everyone: all,
          offset: offset || undefined,
        });
        if (turn !== asked.current) return;
        if (all) setMayAudit(true);
        setRecordings((old) =>
          offset ? [...(old ?? []), ...page.recordings] : page.recordings,
        );
        setTotal(page.total);
        setError("");
      } catch (e) {
        if (turn !== asked.current) return;
        // Loads again as "own" through the changed key.
        if (all && e instanceof ApiError && e.status === 403)
          setMayAudit(false);
        else setError(errorText(e, t("sessionRecording.list.loadFailed")));
      }
    },
    [client, key],
  );

  useEffect(() => {
    setRecordings(null);
    setError("");
    void load(0);
  }, [load]);

  return {
    recordings,
    total,
    error,
    mayAudit: mayAudit === true,
    refresh: () => load(0),
    loadMore: () => load(recordings?.length ?? 0),
  };
}
