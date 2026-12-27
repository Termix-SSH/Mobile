import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { SyncIcon, TrashIcon } from "@/ui/icons";
import { Button, EmptyState, ListRow, LoadingState, Sheet } from "@/ui";
import { useThemeColor } from "@/contexts/ThemeContext";
import { toast } from "@/utils/toast";
import { FileTypeIcon } from "./list/FileRow";
import { formatDate, formatFileSize } from "./utils/fileUtils";
import type { TrashItem } from "@/core/api/types";
import type { TrashApi } from "./backend/types";
import { t } from "@/i18n";
import { toUserMessage } from "@/core/errors";

/**
 * Deleted files go to the host's trash rather than away, so this lists them
 * and allows restoring or deleting them for good.
 */
export function TrashView({
  visible,
  trash,
  onClose,
  onRestored,
}: {
  visible: boolean;
  trash: TrashApi;
  onClose: () => void;
  onRestored: () => void;
}) {
  const color = useThemeColor();
  const [items, setItems] = useState<TrashItem[]>([]);
  const [retentionDays, setRetentionDays] = useState(0);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await trash.list();
      setItems(res.items);
      setRetentionDays(res.retentionDays);
    } catch (e: any) {
      toast.error(
        toUserMessage(e, t("fileManager.trashView.failedToLoadTrash")),
      );
    } finally {
      setLoading(false);
    }
  }, [trash]);

  useEffect(() => {
    if (visible) load();
  }, [visible, load]);

  const restore = async (item: TrashItem) => {
    setBusyId(item.id);
    try {
      await trash.restore(item.id);
      toast.success(t("fileManager.trashView.restored", { name: item.name }));
      setItems((prev) => prev.filter((i) => i.id !== item.id));
      onRestored();
    } catch (e: any) {
      toast.error(toUserMessage(e, t("fileManager.trashView.failedToRestore")));
    } finally {
      setBusyId(null);
    }
  };

  const purge = async (item: TrashItem) => {
    setBusyId(item.id);
    try {
      await trash.remove(item.id);
      setItems((prev) => prev.filter((i) => i.id !== item.id));
    } catch (e: any) {
      toast.error(toUserMessage(e, t("fileManager.trashView.failedToDelete")));
    } finally {
      setBusyId(null);
    }
  };

  const empty = async () => {
    setLoading(true);
    try {
      await trash.empty();
      setItems([]);
      toast.success(t("fileManager.trashView.trashEmptied"));
    } catch (e: any) {
      toast.error(
        toUserMessage(e, t("fileManager.trashView.failedToEmptyTrash")),
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <Sheet
      scroll
      visible={visible}
      onClose={onClose}
      title={t("fileManager.trashView.trash")}
      description={
        retentionDays > 0
          ? t("fileManager.trashView.itemsAreRemovedAfterDays", {
              retentionDays,
            })
          : undefined
      }
      icon={<TrashIcon color={color("fg-dim")} />}
      footer={
        <View className="flex-row gap-2">
          <Button variant="normal" className="flex-1" onPress={onClose}>
            {t("fileManager.trashView.close")}
          </Button>
          <Button
            variant="danger"
            className="flex-1"
            disabled={items.length === 0 || loading}
            onPress={empty}
          >
            {t("fileManager.trashView.emptyTrash")}
          </Button>
        </View>
      }
    >
      {loading ? (
        <LoadingState />
      ) : items.length === 0 ? (
        <EmptyState
          icon={TrashIcon}
          title={t("fileManager.trashView.trashIsEmpty")}
        />
      ) : (
        items.map((item) => (
          <ListRow
            key={item.id}
            dimmed={busyId === item.id}
            leading={
              <FileTypeIcon
                type={item.isDirectory ? "directory" : "file"}
                color={color(item.isDirectory ? "accent" : "fg-dim")}
              />
            }
            title={item.name}
            meta={[
              item.originalPath,
              formatDate(item.deletedAt),
              item.isDirectory ? "" : formatFileSize(item.size),
            ]
              .filter(Boolean)
              .join(" | ")}
            menuLabel={t("fileManager.list.fileRow.moreFor", {
              name: item.name,
            })}
            menu={[
              {
                id: "restore",
                icon: SyncIcon,
                label: t("fileManager.trashView.restore2"),
                disabled: busyId === item.id,
                onPress: () => void restore(item),
              },
              {
                id: "delete",
                separated: true,
                destructive: true,
                icon: TrashIcon,
                label: t("fileManager.trashView.deleteForGood2"),
                disabled: busyId === item.id,
                onPress: () => void purge(item),
              },
            ]}
          />
        ))
      )}
    </Sheet>
  );
}
