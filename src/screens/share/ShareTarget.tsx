import { useEffect, useMemo, useRef, useState } from "react";
import { FlatList, View } from "react-native";
import { useIncomingShare } from "expo-sharing";
import { FileIcon, ServerIcon } from "@/ui/icons";
import { Screen } from "@/components/Screen";
import { useThemeColor } from "@/contexts/ThemeContext";
import { useAccounts, accountLabel } from "@/core/accounts";
import { SessionAccountProvider } from "@/core/accounts/session";
import { useLiveList, useSessionRepositories } from "@/core/data/hooks";
import { toUserMessage } from "@/core/errors";
import {
  FileManager,
  type FileManagerHandle,
} from "@/features/file-manager/FileManager";
import { FILES_TAB_TYPE } from "@/features/file-manager/CompanionFiles";
import { formatFileSize } from "@/features/file-manager/utils/fileUtils";
import type { SSHHost } from "@/types";
import {
  Button,
  ChoiceChip,
  EmptyState,
  ErrorLine,
  ListRow,
  LoadingState,
  Pane,
  Text,
  useConfirm,
} from "@/ui";
import { isSshHost } from "@/utils/hosts";
import { toast } from "@/utils/toast";
import { openTab } from "@/screens/shell/navigate";
import { toSharedFiles, type SharedFile } from "./incoming";
import { t } from "@/i18n";

function HostPicker({ onPick }: { onPick: (host: SSHHost) => void }) {
  const color = useThemeColor();
  const repos = useSessionRepositories();
  const hosts = useLiveList(repos.hosts, () => repos.hosts.list(), [repos]);
  const ssh = hosts.data.filter(isSshHost);
  if (hosts.loading && !ssh.length) {
    return <LoadingState />;
  }
  return (
    <FlatList
      data={ssh}
      keyExtractor={(h) => String(h.id)}
      ListEmptyComponent={
        <EmptyState
          icon={ServerIcon}
          title={t("share.shareTarget.noSshHostsHere")}
        />
      }
      renderItem={({ item }) => (
        <ListRow
          title={item.name || item.ip}
          meta={`${item.username}@${item.ip}:${item.port}`}
          icon={<ServerIcon color={color("fg-dim")} />}
          onPress={() => onPick(item)}
        />
      )}
    />
  );
}

const NOTHING: SharedFile[] = [];

/** Where files other apps share with Termix land: pick a host and a folder, then upload. */
export default function ShareTarget({ shared }: { shared?: SharedFile[] }) {
  const { accounts, active } = useAccounts();
  const share = useIncomingShare();
  const [read, setFiles] = useState<SharedFile[] | null>(shared ?? null);
  const [accountId, setAccountId] = useState(active.id);
  const [host, setHost] = useState<SSHHost | null>(null);
  const [sent, setSent] = useState(false);
  const manager = useRef<FileManagerHandle>(null);
  const confirm = useConfirm();

  // Opened with nothing shared, like after going back to it.
  const none = !share.isResolving && !share.sharedPayloads.length;
  const files = read ?? (none ? NOTHING : null);

  useEffect(() => {
    if (share.isResolving || read) return;
    if (!share.resolvedSharedPayloads.length) return;
    toSharedFiles(share.resolvedSharedPayloads)
      .then(setFiles)
      .catch((e) => {
        toast.error(
          toUserMessage(e, t("share.shareTarget.couldNotReadWhatWas")),
        );
        setFiles([]);
      });
  }, [share.isResolving, share.resolvedSharedPayloads, read]);

  const total = useMemo(
    () => (files ?? []).reduce((n, f) => n + (f.size ?? 0), 0),
    [files],
  );

  const leave = async () => {
    const running = manager.current?.activeTransfers() ?? 0;
    if (
      running > 0 &&
      !(await confirm({
        title: t("share.shareTarget.stopTheUploads"),
        description: t("share.shareTarget.uploadsStillGoing", {
          count: running,
        }),
        confirmLabel: t("share.shareTarget.stopAndLeave"),
      }))
    ) {
      return;
    }
    share.clearSharedPayloads();
    openTab("/(tabs)/hosts");
  };

  const back = () => {
    if (host && !sent) setHost(null);
    else void leave();
  };

  const subtitle = files
    ? t("share.shareTarget.filesSize", {
        count: files.length,
        size: formatFileSize(total),
      })
    : t("share.shareTarget.readingWhatWasShared");

  return (
    <Screen
      title={
        host
          ? t("share.shareTarget.sendTo", { name: host.name })
          : t("share.shareTarget.sendToAHost")
      }
      subtitle={subtitle}
      onBack={back}
    >
      {!files ? (
        <View className="flex-1 items-center justify-center p-4">
          {share.error ? (
            <ErrorLine>{toUserMessage(share.error)}</ErrorLine>
          ) : (
            <LoadingState />
          )}
        </View>
      ) : !files.length ? (
        <EmptyState
          icon={FileIcon}
          title={t("share.shareTarget.nothingToSend")}
          action={
            <Button onPress={() => void leave()}>
              {t("share.shareTarget.close")}
            </Button>
          }
        />
      ) : (
        <SessionAccountProvider accountId={accountId}>
          <Pane edge="bottom" className="px-3 py-2">
            {files.slice(0, 3).map((f) => (
              <Text
                key={f.path}
                numberOfLines={1}
                className="text-small text-fg-dim"
              >
                {f.size != null
                  ? `${f.name} | ${formatFileSize(f.size)}`
                  : f.name}
              </Text>
            ))}
            {files.length > 3 ? (
              <Text className="text-small text-fg-dim">
                {t("share.shareTarget.andMore", { count: files.length - 3 })}
              </Text>
            ) : null}
          </Pane>
          {!host ? (
            <>
              {accounts.length > 1 ? (
                <Pane edge="bottom" className="flex-row flex-wrap gap-2 p-3">
                  {accounts.map((a) => (
                    <ChoiceChip
                      key={a.id}
                      label={accountLabel(a)}
                      selected={a.id === accountId}
                      onPress={() => setAccountId(a.id)}
                    />
                  ))}
                </Pane>
              ) : null}
              <HostPicker key={accountId} onPick={setHost} />
            </>
          ) : (
            <View className="flex-1">
              <FileManager
                ref={manager}
                host={host}
                type={FILES_TAB_TYPE}
                isVisible
                onClose={() => setHost(null)}
              />
              <Pane
                edge="top"
                tone="frame"
                className="flex-row justify-end gap-2 p-3"
              >
                <Button variant="ghost" onPress={() => void leave()}>
                  {sent
                    ? t("share.shareTarget.done")
                    : t("share.shareTarget.cancel")}
                </Button>
                <Button
                  disabled={sent}
                  onPress={() => {
                    manager.current?.uploadLocal(
                      files.map((f) => ({ path: f.path, name: f.name })),
                    );
                    setSent(true);
                  }}
                >
                  {t("share.shareTarget.uploadHere")}
                </Button>
              </Pane>
            </View>
          )}
        </SessionAccountProvider>
      )}
    </Screen>
  );
}
