import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { HistoryIcon, CrosshairsIcon, TerminalIcon } from "@/ui/icons";
import { ContextSheet } from "@/screens/sessions/shared";
import { useUiColors } from "@/contexts/ThemeContext";
import type { CompanionProps } from "@/core/features/types";
import { toast } from "@/utils/toast";
import { shellQuote } from "./backend/paths";
import { FileManager, type FileManagerHandle } from "./FileManager";
import {
  clearPaths,
  listPaths,
  recordPath,
  type PathHistory,
} from "./path-history";
import { updateFileSettings, useFileSettings } from "./settings";
import { t } from "@/i18n";

export const FILES_TAB_TYPE = "filemanager";

function Tool({
  label,
  onPress,
  children,
}: {
  label: string;
  onPress: () => void;
  children: React.ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="h-10 w-10 items-center justify-center active:bg-muted"
    >
      {children}
    </Pressable>
  );
}

/**
 * Files beside a terminal: opens in the terminal's folder, follows it while
 * shown, and can send the terminal to the folder on screen.
 */
export function CompanionFiles({
  session,
  getHandle,
  isVisible,
  layout,
  close,
}: CompanionProps) {
  const colors = useUiColors();
  const settings = useFileSettings();
  const files = useRef<FileManagerHandle>(null);
  const [cwd, setCwd] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [history, setHistory] = useState<PathHistory>({
    frequent: [],
    recent: [],
  });
  const hostKey = `${session.accountId}:${session.host.id}`;
  const follow = settings.companionFollowTerminal;

  // The parent may pass a new function each render; keep the latest one.
  const handleRef = useRef(getHandle);
  handleRef.current = getHandle;
  const sync = useCallback(async () => {
    const path = await handleRef.current()?.getCwd?.();
    if (path) setCwd(path);
    return path ?? null;
  }, []);

  // Read the folder once when first shown, then keep checking while following.
  useEffect(() => {
    if (!isVisible) return;
    void sync();
    if (!follow) return;
    const id = setInterval(
      () => void sync(),
      settings.companionSyncInterval * 1000,
    );
    return () => clearInterval(id);
  }, [isVisible, follow, settings.companionSyncInterval, sync]);

  const cdTerminal = () => {
    const handle = handleRef.current();
    const path = files.current?.currentPath();
    if (!handle || !path) {
      toast.error(t("fileManager.companionFiles.theTerminalIsnTOpen"));
      return;
    }
    handle.sendInput(`cd ${shellQuote(path)}\r`);
    setCwd(path);
  };

  const openHistory = async () => {
    setHistory(await listPaths(hostKey));
    setHistoryOpen(true);
  };

  const historyActions = [
    ...history.frequent.map((p) => ({
      key: `f:${p}`,
      icon: <CrosshairsIcon size={16} color={colors.brand} />,
      label: p,
      onPress: () => files.current?.navigate(p),
    })),
    ...history.recent.map((p) => ({
      key: `r:${p}`,
      icon: <HistoryIcon size={16} color={colors.text} />,
      label: p,
      onPress: () => files.current?.navigate(p),
    })),
    (history.frequent.length > 0 || history.recent.length > 0) && {
      key: "clear",
      icon: <HistoryIcon size={16} color={colors.destructive} />,
      label: t("fileManager.companionFiles.clearHistory"),
      destructive: true,
      onPress: () => void clearPaths(hostKey),
    },
  ];

  return (
    <View className="flex-1 bg-background">
      <FileManager
        ref={files}
        host={session.host}
        sessionId={session.id}
        type={FILES_TAB_TYPE}
        isVisible={isVisible}
        origin={session.origin}
        compact={layout === "side"}
        followPath={follow ? cwd : null}
        onPathChange={(p) =>
          void recordPath(hostKey, p, settings.companionHistorySize)
        }
        onClose={close}
        toolbarExtra={
          <>
            <Tool
              label={
                follow
                  ? t("fileManager.companionFiles.stopFollowingTheTerminal")
                  : t("fileManager.companionFiles.followTheTerminal")
              }
              onPress={() =>
                void updateFileSettings({ companionFollowTerminal: !follow })
              }
            >
              {follow ? (
                <CrosshairsIcon size={17} color={colors.brand} />
              ) : (
                <CrosshairsIcon size={17} color={colors.text} />
              )}
            </Tool>
            <Tool
              label={t("fileManager.companionFiles.goToTheTerminalS")}
              onPress={() =>
                void sync().then((p) => p && files.current?.navigate(p))
              }
            >
              <CrosshairsIcon size={17} color={colors.text} />
            </Tool>
            <Tool
              label={t("fileManager.companionFiles.cdTheTerminalHere")}
              onPress={cdTerminal}
            >
              <TerminalIcon size={17} color={colors.text} />
            </Tool>
            <Tool
              label={t("fileManager.companionFiles.folderHistory")}
              onPress={() => void openHistory()}
            >
              <HistoryIcon size={17} color={colors.text} />
            </Tool>
          </>
        }
      />
      <ContextSheet
        visible={historyOpen}
        onClose={() => setHistoryOpen(false)}
        title={t("fileManager.companionFiles.folderHistory")}
        subtitle={
          history.frequent.length || history.recent.length
            ? t("fileManager.companionFiles.mostUsedFirstThenRecent")
            : t("fileManager.companionFiles.noFoldersYet")
        }
        actions={historyActions}
      />
    </View>
  );
}
