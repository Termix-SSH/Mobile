import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { FileDirectoryIcon } from "@/ui/icons";
import {
  ActionRow,
  Button,
  EmptyState,
  InlineView,
  LoadingState,
  Notice,
} from "@/ui";
import { toUserMessage } from "@/core/errors";
import type { FileBackend, FileEntry } from "./backend/types";
import { Breadcrumbs } from "./list/Breadcrumbs";
import { FileList } from "./list/FileList";
import { isFolderLike } from "./list/FileRow";
import { sortEntries } from "./utils/fileUtils";
import { t } from "@/i18n";

const NONE: FileEntry[] = [];
const NOT_SELECTED = new Set<string>();

/** Browse folders only and pick one, for move, copy and files shared in. */
export function DestinationPicker({
  open,
  title,
  confirmLabel,
  backend,
  startPath,
  onClose,
  onPick,
}: {
  open: boolean;
  title: string;
  confirmLabel: string;
  backend: FileBackend;
  startPath: string;
  onClose: () => void;
  onPick: (path: string) => void;
}) {
  const [path, setPath] = useState(startPath);
  const [folders, setFolders] = useState<FileEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (target: string) => {
      setLoading(true);
      setError(null);
      try {
        const res = await backend.list(target);
        setPath(res.path);
        setFolders(sortEntries(res.files.filter(isFolderLike)));
      } catch (e) {
        setError(
          toUserMessage(
            e,
            t("fileManager.destinationPicker.couldNotOpenThisFolder"),
          ),
        );
      } finally {
        setLoading(false);
      }
    },
    [backend],
  );

  useEffect(() => {
    if (open) void load(startPath);
  }, [open, startPath, load]);

  return (
    <InlineView
      open={open}
      onClose={onClose}
      title={title}
      subtitle={path}
      bare
      scroll={false}
      footer={
        <View className="flex-row gap-2">
          <Button variant="normal" className="flex-1" onPress={onClose}>
            {t("fileManager.destinationPicker.cancel")}
          </Button>
          <Button
            className="flex-1"
            disabled={loading || !!error}
            onPress={() => onPick(path)}
          >
            {confirmLabel}
          </Button>
        </View>
      }
    >
      <ActionRow fit>
        <Breadcrumbs path={path} onNavigate={(p) => void load(p)} />
      </ActionRow>
      {error ? <Notice tone="error">{error}</Notice> : null}
      {loading && !folders.length ? (
        <LoadingState className="flex-1" />
      ) : (
        <FileList
          path={path}
          files={error ? NONE : folders}
          selected={NOT_SELECTED}
          selecting={false}
          refreshing={false}
          onRefresh={() => void load(path)}
          onPress={(f) => void load(f.path)}
          empty={
            error ? null : (
              <EmptyState
                icon={FileDirectoryIcon}
                title={t("fileManager.destinationPicker.noFoldersHere")}
              />
            )
          }
        />
      )}
    </InlineView>
  );
}
