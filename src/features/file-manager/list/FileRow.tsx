import { memo } from "react";
import { View } from "react-native";
import {
  CheckboxIcon,
  FileIcon,
  FileDirectoryIcon,
  FileDirectorySymlinkIcon,
  LinkIcon,
  SquareIcon,
} from "@/ui/icons";
import { ListRow, Text } from "@/ui";
import { MAX_FONT_SCALE } from "@/ui/Text";
import { SIZES, SPACE } from "@/constants/tokens";
import type { FileEntry } from "../backend/types";
import { formatDate, formatFileSize, modeText } from "../utils/fileUtils";
import { t } from "@/i18n";

/** Every row is this tall at normal text size, so the list can jump to any row. */
export const ROW_HEIGHT = 56;
// The two text lines take this much of a row; the rest is padding.
const TEXT_PART = 34;

/**
 * The row height for the system text size and the app's own, so big text fits.
 * With columns there is one line instead of two.
 */
export function fileRowHeight(
  fontScale: number,
  appScale = 1,
  columns = false,
): number {
  const scale = Math.max(1, Math.min(fontScale, MAX_FONT_SCALE)) * appScale;
  const [least, text] = columns
    ? [SIZES.touch, TEXT_PART / 2]
    : [ROW_HEIGHT, TEXT_PART];
  return Math.max(least, Math.round(least + text * (scale - 1)));
}

/** Widths of the columns after the name, on a tablet. */
export const FILE_COLUMNS = {
  size: "13%",
  modified: "17%",
  mode: "18%",
  owner: "13%",
} as const;

/** Where the columns of a row start and end. Selecting swaps the menu button for a checkbox. */
export const rowInset = (selecting: boolean) => ({
  left:
    SPACE[3] + (selecting ? SIZES.icon + SPACE[3] : 0) + SIZES.icon + SPACE[2],
  right: SPACE[1] + (selecting ? 0 : SIZES.touch + SPACE[2]),
});

export const isFolderLike = (f: FileEntry) =>
  f.type === "directory" || (f.type === "link" && f.targetType === "directory");

export function rowMeta(file: FileEntry): string {
  const parts: string[] = [];
  if (!isFolderLike(file)) parts.push(formatFileSize(file.size));
  const date = formatDate(file.mtime);
  if (date) parts.push(date);
  const mode = modeText(file.mode).symbolic;
  if (mode) parts.push(mode);
  if (file.owner) parts.push(file.owner);
  return parts.join(" | ");
}

/** Folders and links stand out in the accent, files stay quiet. */
export function FileTypeIcon({
  type,
  targetType,
  color,
}: {
  type: FileEntry["type"];
  targetType?: FileEntry["targetType"];
  color: string;
}) {
  const Icon =
    type === "directory"
      ? FileDirectoryIcon
      : type === "link"
        ? targetType === "directory"
          ? FileDirectorySymlinkIcon
          : LinkIcon
        : FileIcon;
  return <Icon color={color} />;
}

export interface RowColors {
  accent: string;
  dim: string;
  /** On the selected row's color. */
  selected: string;
}

export const FileRow = memo(function FileRow({
  file,
  selecting,
  selected,
  colors,
  height = ROW_HEIGHT,
  columns = false,
  onPress,
  onMenu,
}: {
  file: FileEntry;
  selecting: boolean;
  selected: boolean;
  colors: RowColors;
  height?: number;
  /** Size, date, mode and owner in columns, on one line. */
  columns?: boolean;
  onPress: (file: FileEntry) => void;
  /** The row's menu, behind its button, a long press and a right click. */
  onMenu?: (file: FileEntry, at: { x: number; y: number }) => void;
}) {
  const Box = selected ? CheckboxIcon : SquareIcon;
  const ink = selected ? "text-selected-fg" : "text-fg";
  const quiet = selected ? "text-selected-fg" : "text-fg-dim";
  const cell = (width: `${number}%`, value: string) => (
    <View style={{ width }}>
      <Text numberOfLines={1} className={`text-small ${quiet}`}>
        {value}
      </Text>
    </View>
  );
  const name = (
    <Text numberOfLines={1} className={`shrink text-normal ${ink}`}>
      {file.name}
    </Text>
  );
  const target =
    file.type === "link" && file.linkTarget ? (
      <Text numberOfLines={1} className={`shrink text-small ${quiet}`}>
        {`-> ${file.linkTarget}`}
      </Text>
    ) : null;
  return (
    <ListRow
      style={{ height }}
      onPress={() => onPress(file)}
      onMenu={onMenu && !selecting ? (at) => onMenu(file, at) : undefined}
      menuLabel={t("fileManager.list.fileRow.moreFor", { name: file.name })}
      accessibilityLabel={file.name}
      selected={selected}
      leading={
        <View className="flex-row items-center gap-3">
          {selecting ? (
            <Box color={selected ? colors.selected : colors.dim} />
          ) : null}
          <FileTypeIcon
            type={file.type}
            targetType={file.targetType}
            color={
              selected
                ? colors.selected
                : file.type === "file"
                  ? colors.dim
                  : colors.accent
            }
          />
        </View>
      }
      title={
        columns ? (
          <View className="flex-1 flex-row items-center gap-3">
            <View className="min-w-0 flex-1 flex-row items-center gap-2">
              {name}
              {target}
            </View>
            {cell(
              FILE_COLUMNS.size,
              isFolderLike(file) ? "" : formatFileSize(file.size),
            )}
            {cell(FILE_COLUMNS.modified, formatDate(file.mtime))}
            {cell(FILE_COLUMNS.mode, modeText(file.mode).symbolic)}
            {cell(FILE_COLUMNS.owner, file.owner ?? "")}
          </View>
        ) : (
          name
        )
      }
      badges={columns ? null : target}
      meta={columns ? undefined : rowMeta(file)}
    />
  );
});
