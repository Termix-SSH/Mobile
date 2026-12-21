import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BackHandler, Pressable, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PackageIcon, SyncIcon } from "@/ui/icons";
import { useAccounts, useClient } from "@/core/accounts";
import { features } from "@/core/features";
import type { FrameViewTarget, ShellCall } from "@/core/plugins/frame-protocol";
import { unavailableText } from "@/core/plugins/list";
import { framePlugin, viewLabel } from "@/core/plugins/webview";
import { useThemeColor } from "@/contexts/ThemeContext";
import { useTerminalSessions } from "@/contexts/TerminalSessionsContext";
import { frameDevice } from "@/features/plugin-webview/device";
import { PluginIcon } from "@/features/plugin-webview/PluginIcon";
import {
  PluginWebView,
  type PluginWebViewHandle,
} from "@/features/plugin-webview/PluginWebView";
import { handleShellCall } from "@/features/plugin-webview/shell";
import { EmptyState, Text } from "@/ui";
import { hasPluginSettings, PluginSettingsView } from "./PluginSettingsView";
import { Screen } from "@/components/Screen";
import { openTab } from "@/screens/shell/navigate";
import { t } from "@/i18n";

/** A server plugin's screen that is not about one host (Homepage, Alerts). */
export default function PluginScreen() {
  const params = useLocalSearchParams<{
    pluginId: string;
    view?: string;
    account?: string;
    /** Opens its settings, for a plugin that has pages too. */
    settings?: string;
  }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const color = useThemeColor();
  const { active } = useAccounts();
  const client = useClient(params.account ?? active.id);
  const { navigateToSessions } = useTerminalSessions();
  const web = useRef<PluginWebViewHandle>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => client?.subscribe(() => setVersion((n) => n + 1)), [client]);

  const entry = useMemo(
    () => client?.serverPlugins?.find((p) => p.id === params.pluginId) ?? null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [client, params.pluginId, version],
  );
  const plugin = useMemo(
    () => (entry ? framePlugin(entry, features, frameDevice()) : null),
    [entry],
  );
  const missing = unavailableText(entry);

  const first =
    plugin?.views.find((v) => v.view === params.view) ??
    plugin?.views.find((v) => !v.host);
  const [target, setTarget] = useState<FrameViewTarget | null>(null);
  const view = target ?? (first ? { view: first.view } : null);
  const shown = plugin?.views.find((v) => v.view === view?.view);

  // A page the plugin opened from its own goes back to where it started.
  const opened = target !== null;
  const close = useCallback(() => {
    if (opened) {
      setTarget(null);
      return;
    }
    if (router.canGoBack()) router.back();
    else openTab("/(tabs)/home");
  }, [router, opened]);

  useEffect(() => {
    let handling = false;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (handling) return true;
      handling = true;
      void (web.current?.goBack() ?? Promise.resolve(false)).then((handled) => {
        handling = false;
        if (!handled) close();
      });
      return true;
    });
    return () => sub.remove();
  }, [close]);

  const onShell = useCallback(
    (call: ShellCall, args: unknown[]) => {
      if (!client || !plugin) return;
      handleShellCall(
        {
          client,
          plugin,
          navigateToSessions: (host, type) => navigateToSessions(host, type),
          showView: setTarget,
          close,
        },
        call,
        args,
      );
    },
    [client, plugin, navigateToSessions, close],
  );

  const muted = color("muted-foreground");

  return (
    <Screen
      onBack={close}
      titleNode={
        <View className="flex-row items-center gap-2">
          <PluginIcon
            name={shown?.icon ?? plugin?.icon}
            size={16}
            color={muted}
          />
          <Text
            weight="bold"
            className="min-w-0 flex-1 text-screen-title text-foreground"
            numberOfLines={1}
          >
            {plugin && shown && !params.settings
              ? viewLabel(plugin, shown)
              : (plugin?.name ?? entry?.name ?? "")}
          </Text>
        </View>
      }
      headerRight={
        plugin && !params.settings ? (
          <Pressable
            onPress={() => web.current?.reload()}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={t("plugins.pluginScreen.reload")}
            className="h-9 w-9 items-center justify-center"
          >
            <SyncIcon size={18} color={muted} />
          </Pressable>
        ) : undefined
      }
    >
      <View className="flex-1" style={{ paddingBottom: insets.bottom }}>
        {client &&
        entry &&
        (!plugin || params.settings) &&
        hasPluginSettings(entry) ? (
          <PluginSettingsView client={client} entry={entry} />
        ) : client && plugin && view ? (
          <PluginWebView
            ref={web}
            client={client}
            plugin={plugin}
            view={view}
            onShell={onShell}
          />
        ) : (
          <EmptyState
            className="flex-1"
            icon={PackageIcon}
            title={missing.title}
            hint={missing.hint}
          />
        )}
      </View>
    </Screen>
  );
}
