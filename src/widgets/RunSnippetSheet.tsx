import { useCallback, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { PlayIcon, ServerIcon } from "@/ui/icons";
import { useThemeColor } from "@/contexts/ThemeContext";
import {
  EmptyState,
  LoadingState,
  Sheet,
  SheetBody,
  SheetRow,
  Spinner,
  Text,
} from "@/ui";
import { toast } from "@/utils/toast";
import { systemLogger } from "@/core/log/logger";
import type { SSHHost, Snippet } from "@/types";
import { accounts, api } from "@/core/accounts";
import { serverHostId, serverSnippetId } from "@/core/sync";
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

      setRunningHostId(host.id);
      try {
        // The phone's copy has its own ids; the server runs by its own.
        const accountId = accounts.active().id;
        const result = await api().snippets.executeSnippet(
          await serverSnippetId(accountId, snippet),
          await serverHostId(accountId, host),
        );
        AsyncStorage.setItem(LAST_HOST_KEY, String(host.id)).catch(() => {});

        if (result?.success === false) {
          toast.error(
            result.error ||
              t("widgets.runSnippetSheet.failedOn", {
                name: snippet.name,
                name2: host.name,
              }),
          );
        } else {
          // Show the first line of output when there is any - a bare "ran it"
          // leaves the user guessing whether anything happened.
          const preview = (result?.output ?? "").trim().split("\n")[0];
          toast.success(
            preview
              ? t("widgets.runSnippetSheet.on", {
                  name: snippet.name,
                  name2: host.name,
                  value: preview.slice(0, 80),
                })
              : t("widgets.runSnippetSheet.ranOn", {
                  name: snippet.name,
                  name2: host.name,
                }),
          );
        }
        onClose();
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : t("widgets.runSnippetSheet.failedToRunSnippet");
        toast.error(message);
      } finally {
        setRunningHostId(null);
      }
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
        ordered.map((host) => (
          <SheetRow
            key={host.id}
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
        ))
      )}
    </Sheet>
  );
}
