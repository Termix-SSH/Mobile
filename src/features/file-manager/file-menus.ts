import {
  ArrowSwitchIcon,
  BookmarkIcon,
  CheckboxIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  CopyIcon,
  DiffIcon,
  DownloadIcon,
  EyeClosedIcon,
  EyeIcon,
  FileAddedIcon,
  FileDirectoryIcon,
  FileMovedIcon,
  InfoIcon,
  LinkExternalIcon,
  LinkIcon,
  LockIcon,
  PencilIcon,
  ShareAndroidIcon,
  SyncIcon,
  TrashIcon,
  UploadIcon,
} from "@/ui/icons";
import type { MenuItem } from "@/ui";
import { t as tr } from "@/i18n";
import type { FileEntry } from "./backend/types";
import { isFolderLike } from "./list/FileRow";
import { isTextFile, type SortBy } from "./utils/fileUtils";

export interface ItemMenuActions {
  open: (entry: FileEntry) => void;
  openWith: (entry: FileEntry) => void;
  download: (entry: FileEntry) => void;
  share: (entry: FileEntry) => void;
  select: (entry: FileEntry) => void;
  rename: (entry: FileEntry) => void;
  /** Only where the host can copy, like `copy`. */
  copyTo?: (entry: FileEntry) => void;
  moveTo: (entry: FileEntry) => void;
  cut: (entry: FileEntry) => void;
  copy?: (entry: FileEntry) => void;
  copyPath: (entry: FileEntry) => void;
  /** Only where the host can make links. */
  makeLink?: (entry: FileEntry) => void;
  /** Only where files have permissions. */
  permissions?: (entry: FileEntry) => void;
  properties: (entry: FileEntry) => void;
  remove: (entry: FileEntry) => void;
}

/** The menu of one row. */
export function itemMenu(
  entry: FileEntry,
  trash: boolean,
  on: ItemMenuActions,
): MenuItem[] {
  const folder = isFolderLike(entry);
  const items: (MenuItem | false)[] = [
    {
      id: "open",
      icon: EyeIcon,
      label:
        !folder && isTextFile(entry.name)
          ? tr("fileManager.edit")
          : tr("fileManager.open"),
      onPress: () => on.open(entry),
    },
    !folder && {
      id: "openWith",
      system: true,
      icon: LinkExternalIcon,
      label: tr("fileManager.openWith"),
      onPress: () => on.openWith(entry),
    },
    {
      id: "download",
      icon: DownloadIcon,
      label: folder
        ? tr("fileManager.downloadFolder")
        : tr("fileManager.download"),
      onPress: () => on.download(entry),
    },
    !folder && {
      id: "share",
      system: true,
      icon: ShareAndroidIcon,
      label: tr("fileManager.share"),
      onPress: () => on.share(entry),
    },
    {
      id: "select",
      icon: CheckboxIcon,
      label: tr("fileManager.select"),
      onPress: () => on.select(entry),
    },
    {
      id: "rename",
      separated: true,
      icon: PencilIcon,
      label: tr("fileManager.rename"),
      onPress: () => on.rename(entry),
    },
    !!on.copyTo && {
      id: "copy",
      icon: CopyIcon,
      label: tr("fileManager.copyTo"),
      onPress: () => on.copyTo?.(entry),
    },
    {
      id: "move",
      icon: FileMovedIcon,
      label: tr("fileManager.moveTo"),
      onPress: () => on.moveTo(entry),
    },
    {
      id: "cut",
      icon: DiffIcon,
      label: tr("fileManager.cut"),
      onPress: () => on.cut(entry),
    },
    !!on.copy && {
      id: "clip",
      icon: CopyIcon,
      label: tr("fileManager.copy"),
      onPress: () => on.copy?.(entry),
    },
    {
      id: "path",
      separated: true,
      icon: CopyIcon,
      label: tr("fileManager.copyPath"),
      onPress: () => on.copyPath(entry),
    },
    !!on.makeLink && {
      id: "link",
      icon: LinkIcon,
      label: tr("fileManager.makeALinkHere"),
      onPress: () => on.makeLink?.(entry),
    },
    !!on.permissions && {
      id: "perms",
      icon: LockIcon,
      label: tr("fileManager.permissions"),
      onPress: () => on.permissions?.(entry),
    },
    {
      id: "props",
      icon: InfoIcon,
      label: tr("fileManager.properties"),
      onPress: () => on.properties(entry),
    },
    {
      id: "delete",
      separated: true,
      icon: TrashIcon,
      label: trash ? tr("fileManager.moveToTrash") : tr("fileManager.delete2"),
      destructive: true,
      onPress: () => on.remove(entry),
    },
  ];
  return items.filter((item) => item !== false);
}

export function addMenu(on: {
  newFile: () => void;
  newFolder: () => void;
  upload: () => void;
}): MenuItem[] {
  return [
    {
      id: "newFile",
      icon: FileAddedIcon,
      label: tr("fileManager.newFile"),
      onPress: on.newFile,
    },
    {
      id: "newFolder",
      icon: FileDirectoryIcon,
      label: tr("fileManager.newFolder"),
      onPress: on.newFolder,
    },
    {
      id: "upload",
      system: true,
      icon: UploadIcon,
      label: tr("fileManager.uploadFiles"),
      onPress: on.upload,
    },
  ];
}

export function moreMenu({
  wide,
  sortBy,
  sortOrder,
  showHidden,
  onPlaces,
  onRefresh,
  onSelect,
  onTransfers,
  onTrash,
  onFolderProperties,
  onSort,
  onToggleHidden,
}: {
  /** The places are already at the side. */
  wide: boolean;
  sortBy: SortBy;
  sortOrder: "asc" | "desc";
  showHidden: boolean;
  onPlaces: () => void;
  onRefresh: () => void;
  onSelect: () => void;
  onTransfers: () => void;
  /** Only where the host has a trash. */
  onTrash?: () => void;
  onFolderProperties: () => void;
  onSort: (by: SortBy) => void;
  onToggleHidden: () => void;
}): MenuItem[] {
  const sortItem = (by: SortBy, label: string): MenuItem => ({
    id: `sort-${by}`,
    label,
    checked: sortBy === by,
    icon:
      sortBy !== by
        ? undefined
        : sortOrder === "asc"
          ? ChevronUpIcon
          : ChevronDownIcon,
    onPress: () => onSort(by),
  });
  return [
    ...(wide
      ? []
      : [
          {
            id: "places",
            icon: BookmarkIcon,
            label: tr("fileManager.places.places"),
            onPress: onPlaces,
          },
        ]),
    {
      id: "refresh",
      icon: SyncIcon,
      label: tr("fileManager.refresh"),
      onPress: onRefresh,
    },
    {
      id: "select",
      icon: CheckboxIcon,
      label: tr("fileManager.select"),
      onPress: onSelect,
    },
    {
      id: "transfers",
      icon: ArrowSwitchIcon,
      label: tr("fileManager.transfers2"),
      onPress: onTransfers,
    },
    ...(onTrash
      ? [
          {
            id: "trash",
            icon: TrashIcon,
            label: tr("fileManager.trash"),
            onPress: onTrash,
          },
        ]
      : []),
    {
      id: "folderProps",
      icon: InfoIcon,
      label: tr("fileManager.folderProperties"),
      onPress: onFolderProperties,
    },
    {
      ...sortItem("name", tr("fileManager.sortByName")),
      separated: true,
    },
    sortItem("size", tr("fileManager.sortBySize")),
    sortItem("modified", tr("fileManager.sortByDate")),
    {
      id: "hidden",
      separated: true,
      icon: showHidden ? EyeClosedIcon : EyeIcon,
      label: showHidden
        ? tr("fileManager.hideHiddenFiles")
        : tr("fileManager.showHiddenFiles"),
      onPress: onToggleHidden,
    },
  ];
}
