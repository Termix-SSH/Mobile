import { useSyncExternalStore } from "react";
import { FlatList, Platform, View } from "react-native";
import {
  DownloadIcon,
  UploadIcon,
  FileDirectoryOpenFillIcon,
  PauseIcon,
  PlayIcon,
  SyncIcon,
  XIcon,
  ArrowSwitchIcon,
} from "@/ui/icons";
import {
  Button,
  EmptyState,
  IconButton,
  InlineView,
  ListRow,
  Meter,
  Notice,
} from "@/ui";
import { useThemeColor } from "@/contexts/ThemeContext";
import { isTablet } from "@/utils/device-word";
import { formatFileSize } from "../utils/fileUtils";
import type { TransferManager } from "./manager";
import { isActive, summarize, type Transfer } from "./queue";
import { t as tr } from "@/i18n";

export function useTransfers(manager: TransferManager | null): Transfer[] {
  return useSyncExternalStore(
    manager?.subscribe ?? noopSubscribe,
    manager?.getSnapshot ?? emptySnapshot,
    manager?.getSnapshot ?? emptySnapshot,
  );
}

const EMPTY: Transfer[] = [];
const emptySnapshot = () => EMPTY;
const noopSubscribe = () => () => {};

const STATE_LABEL: Record<Transfer["state"], string> = {
  queued: tr("fileManager.transfers.transfersPanel.waiting"),
  running: "",
  paused: tr("fileManager.transfers.transfersPanel.paused"),
  done: tr("fileManager.transfers.transfersPanel.done"),
  failed: tr("fileManager.transfers.transfersPanel.failed"),
  cancelled: tr("fileManager.transfers.transfersPanel.cancelled"),
};

function percent(t: Transfer) {
  if (t.total <= 0) return t.state === "done" ? 100 : 0;
  return Math.min(100, Math.round((t.done / t.total) * 100));
}

function Row({
  t,
  manager,
  onOpen,
}: {
  t: Transfer;
  manager: TransferManager;
  onOpen?: (t: Transfer) => void;
}) {
  const color = useThemeColor();
  const pct = percent(t);
  const sizeText =
    t.total > 0
      ? tr("fileManager.transfers.transfersPanel.doneOf", {
          done: formatFileSize(t.done),
          total: formatFileSize(t.total),
        })
      : formatFileSize(t.done);
  const Kind = t.kind === "download" ? DownloadIcon : UploadIcon;
  const action = (icon: typeof XIcon, label: string, onPress: () => void) => (
    <IconButton icon={icon} label={label} onPress={onPress} />
  );
  return (
    <ListRow
      leading={<Kind color={color("fg-dim")} />}
      title={t.name}
      meta={[
        STATE_LABEL[t.state],
        sizeText,
        t.state === "running" && t.total > 0 ? `${pct}%` : "",
        t.error ?? "",
      ]
        .filter(Boolean)
        .join(" | ")}
      trailing={
        <View className="-mr-2 flex-row">
          {t.state === "running" || t.state === "queued"
            ? action(
                PauseIcon,
                tr("fileManager.transfers.transfersPanel.pause"),
                () => manager.pause(t.id),
              )
            : null}
          {t.state === "paused"
            ? action(
                PlayIcon,
                tr("fileManager.transfers.transfersPanel.resume"),
                () => manager.resume(t.id),
              )
            : null}
          {t.state === "failed" || t.state === "cancelled"
            ? action(
                SyncIcon,
                tr("fileManager.transfers.transfersPanel.tryAgain"),
                () => manager.retry(t.id),
              )
            : null}
          {t.state === "done" && t.kind === "download" && onOpen
            ? action(
                FileDirectoryOpenFillIcon,
                tr("fileManager.transfers.transfersPanel.open"),
                () => onOpen(t),
              )
            : null}
          {isActive(t)
            ? action(
                XIcon,
                tr("fileManager.transfers.transfersPanel.cancel"),
                () => manager.cancel(t.id),
              )
            : null}
        </View>
      }
    >
      {isActive(t) || t.state === "failed" ? (
        <Meter
          percent={pct}
          fill={t.state === "failed" ? "error" : "accent"}
          name={t.name}
          className="mt-1"
        />
      ) : null}
    </ListRow>
  );
}

/** Downloads and uploads of one files tab, newest last. */
export function TransfersPanel({
  open,
  manager,
  onClose,
  onOpen,
}: {
  open: boolean;
  manager: TransferManager;
  onClose: () => void;
  onOpen?: (t: Transfer) => void;
}) {
  const list = useTransfers(manager);
  const sum = summarize(list);
  const hasFinished = list.some((t) => !isActive(t));
  return (
    <InlineView
      open={open}
      onClose={onClose}
      title={tr("fileManager.transfers.transfersPanel.transfers")}
      subtitle={
        sum.active
          ? tr("fileManager.transfers.transfersPanel.goingOf", {
              active: sum.active,
              done: formatFileSize(sum.done),
              total: formatFileSize(sum.total),
            })
          : undefined
      }
      bare
      scroll={false}
      footer={
        list.length ? (
          <View className="flex-row gap-2">
            <Button
              variant="normal"
              className="flex-1"
              disabled={!hasFinished}
              onPress={() => manager.clear()}
            >
              {tr("fileManager.transfers.transfersPanel.clearFinished")}
            </Button>
            <Button
              variant="danger"
              className="flex-1"
              disabled={!sum.active}
              onPress={() => manager.cancelAll()}
            >
              {tr("fileManager.transfers.transfersPanel.cancelAll")}
            </Button>
          </View>
        ) : undefined
      }
    >
      {Platform.OS === "ios" && list.some((t) => t.kind === "download") ? (
        <Notice>
          {tr(
            isTablet()
              ? "fileManager.downloadingToFilesOnMyIpad"
              : "fileManager.downloadingToFilesOnMy",
          )}
        </Notice>
      ) : null}
      <FlatList
        data={list}
        keyExtractor={(t) => t.id}
        renderItem={({ item }) => (
          <Row t={item} manager={manager} onOpen={onOpen} />
        )}
        ListEmptyComponent={
          <EmptyState
            icon={ArrowSwitchIcon}
            title={tr("fileManager.transfers.transfersPanel.noTransfersYet")}
          />
        }
        contentContainerStyle={list.length ? undefined : { flexGrow: 1 }}
      />
    </InlineView>
  );
}
