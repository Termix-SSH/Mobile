import { useCallback, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { PlayIcon, ServerIcon } from "@/ui/icons";
import { useThemeColor } from "@/contexts/ThemeContext";
import {
  EmptyState,
  LoadingState,
  LongRows,
  Sheet,
  SheetBody,
  SheetRow,
  Spinner,
  Text,
} from "@/ui";
import { toast } from "@/utils/toast";
import { systemLogger } from "@/core/log/logger";
import type { SSHHost, Snippet } from "@/types";
import { accountBackend, runOnHost } from "@/features/snippets/run-hosts";
import { hasSnippetInputs } from "@/features/snippets/variables";
import { useRepositories } from "@/core/data/hooks";
import { t } from "@/i18n";

/** Remembers the host a widget-run snippet last targeted. */
const LAST_HOST_KEY = "widgetSnippetLastHostId";

interface RunSnippetSheetProps {
  /** The snippet a widget tap resolved to, or null when nothing is pending. */
  snippet: Snippet | null;
  onClose: () => void;
}

/**
 * Target picker for a snippet launched from the home screen.
 *
 * A snippet has no host of its own, so a widget tap can't know where to run.
 * Rather than guessing, this asks - which doubles as the confirmation step that
 * a home-screen tap otherwise lacks: running a shell command on a server should
 * never happen by accident. The last target is remembered and offered first, so
 * the common case is two taps.
 */
export function RunSnippetSheet({ snippet, onClose }: RunSnippetSheetProps) {
  const color = useThemeColor();
  const repos = useRepositories();

  const [hosts, setHosts] = useState<SSHHost[]>([]);
  const [loading, setLoading] = useState(false);
  const [runningHostId, setRunningHostId] = useState<number | null>(null);
  const [lastHostId, setLastHostId] = useState<number | null>(null);

  const visible = snippet !== null;

  useEffect(() => {
    if (!visible) return;

    let cancelled = false;
    setLoading(true);

    (async () => {
      try {
        const [list, storedHostId] = await Promise.all([
          repos.hosts.list(),
          AsyncStorage.getItem(LAST_HOST_KEY).catch(() => null),
        ]);
        if (cancelled) return;

        const parsed = Number.parseInt(storedHostId ?? "", 10);
        setLastHostId(Number.isInteger(parsed) ? parsed : null);
        setHosts(Array.isArray(list) ? list : []);
      } catch (error) {
        if (cancelled) return;
        setHosts([]);
        toast.error(t("widgets.runSnippetSheet.couldNotLoadYourHosts"));
        systemLogger.warn("[widgets] failed to load hosts for snippet run", {
          operation: "widgets",
          errorMessage: error instanceof Error ? error.message : String(error),
        });
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [visible, repos]);

  const run = useCallback(
    async (host: SSHHost) => {
      if (!snippet || runningHostId !== null) return;

      if (hasSnippetInputs(snippet.content ?? "")) {
        toast.error(t("widgets.systemRequests.asksForValues"));
        return;
      }
      setRunningHostId(host.id);
      const names = { name: snippet.name, name2: host.name || host.ip };
      const result = await runOnHost(accountBackend(null), snippet, host);
      setRunningHostId(null);
      if (!result.ok) {
        toast.error(
          result.error || t("widgets.runSnippetSheet.failedOn", names),
        );
        // It never started, so another host can be picked.
        if (!result.via) return;
      } else {
        // The first line of output, so it is clear something happened.
        const preview = result.output.trim().split("\n")[0].slice(0, 80);
        toast.success(
          preview
            ? t("widgets.runSnippetSheet.on", { ...names, value: preview })
            : t("widgets.runSnippetSheet.ranOn", names),
        );
      }
      AsyncStorage.setItem(LAST_HOST_KEY, String(host.id)).catch(() => {});
      onClose();
    },
    [snippet, runningHostId, onClose],
  );

  // Suggest the previous target first, then the rest in their usual order.
  const ordered = [...hosts].sort((a, b) => {
    if (a.id === lastHostId) return -1;
    if (b.id === lastHostId) return 1;
    return 0;
  });

  return (
    <Sheet
      scroll
      visible={visible}
      onClose={runningHostId === null ? onClose : () => {}}
      title={
        snippet
          ? t("widgets.runSnippetSheet.runOn", { name: snippet.name })
          : t("widgets.runSnippetSheet.runSnippet")
      }
    >
      {snippet?.content ? (
        <SheetBody>
          <Text
            className="font-mono text-small text-fg-dim"
            numberOfLines={2}
            ellipsizeMode="tail"
          >
            {snippet.content.trim()}
          </Text>
        </SheetBody>
      ) : null}

      {loading ? (
        <LoadingState label={t("widgets.runSnippetSheet.loadingHosts")} />
      ) : ordered.length === 0 ? (
        <EmptyState
          icon={ServerIcon}
          title={t("widgets.runSnippetSheet.noHostsAvailable")}
          hint={t("widgets.runSnippetSheet.addAHostInTermix")}
        />
      ) : (
        <LongRows items={ordered}>
          {(host) => (
            <SheetRow
              icon={
                runningHostId === host.id ? (
                  <Spinner size="small" />
                ) : host.id === lastHostId ? (
                  <PlayIcon color={color("accent")} />
                ) : (
                  <ServerIcon color={color("fg-dim")} />
                )
              }
              label={host.name || host.ip}
              onPress={() => run(host)}
              trailing={
                <Text className="text-small text-fg-dim">
                  {host.id === lastHostId
                    ? t("widgets.runSnippetSheet.lastUsed")
                    : host.ip}
                </Text>
              }
            />
          )}
        </LongRows>
      )}
    </Sheet>
  );
}
