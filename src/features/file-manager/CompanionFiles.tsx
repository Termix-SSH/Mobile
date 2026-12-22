import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowRightIcon,
  CrosshairsIcon,
  HistoryIcon,
  TerminalIcon,
} from "@/ui/icons";
import { IconButton, Surface } from "@/ui";
import type { CompanionProps } from "@/core/features/types";
import { toast } from "@/utils/toast";
import { shellQuote } from "./backend/paths";
import { FileManager, type FileManagerHandle } from "./FileManager";
import { updateFileSettings, useFileSettings } from "./settings";
import { t } from "@/i18n";

export const FILES_TAB_TYPE = "filemanager";

/**
 * Files beside a terminal: opens in the terminal's folder, follows it while
 * shown, and can send the terminal to the folder on screen.
 */
export function CompanionFiles({
  session,
  getHandle,
  isVisible,
  close,
}: CompanionProps) {
  const settings = useFileSettings();
  const files = useRef<FileManagerHandle>(null);
  const [cwd, setCwd] = useState<string | null>(null);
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

  return (
    <Surface className="flex-1">
      <FileManager
        ref={files}
        host={session.host}
        sessionId={session.id}
        type={FILES_TAB_TYPE}
        isVisible={isVisible}
        origin={session.origin}
        followPath={follow ? cwd : null}
        historyKey={`${session.accountId}:${session.host.id}`}
        onClose={close}
        tools={
          <>
            <IconButton
              icon={CrosshairsIcon}
              label={
                follow
                  ? t("fileManager.companionFiles.stopFollowingTheTerminal")
                  : t("fileManager.companionFiles.followTheTerminal")
              }
              active={follow}
              onPress={() =>
                void updateFileSettings({ companionFollowTerminal: !follow })
              }
            />
            <IconButton
              icon={ArrowRightIcon}
              label={t("fileManager.companionFiles.goToTheTerminalS")}
              onPress={() =>
                void sync().then((p) => p && files.current?.navigate(p))
              }
            />
            <IconButton
              icon={TerminalIcon}
              label={t("fileManager.companionFiles.cdTheTerminalHere")}
              onPress={cdTerminal}
            />
            <IconButton
              icon={HistoryIcon}
              label={t("fileManager.companionFiles.folderHistory")}
              onPress={() => files.current?.openPlaces()}
            />
          </>
        }
      />
    </Surface>
  );
}
