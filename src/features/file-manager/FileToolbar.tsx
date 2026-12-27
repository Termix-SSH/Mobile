import { View } from "react-native";
import {
  CheckboxIcon,
  CopyIcon,
  DownloadIcon,
  FileMovedIcon,
  PasteIcon,
  PlusIcon,
  SearchIcon,
  TrashIcon,
  XIcon,
} from "@/ui/icons";
import {
  ActionRow,
  IconButton,
  MenuButton,
  SearchBox,
  Text,
  ToolRow,
  type MenuItem,
} from "@/ui";
import { t as tr } from "@/i18n";
import { Breadcrumbs } from "./list/Breadcrumbs";

/** The row over the list while rows are picked. */
export function SelectionToolbar({
  count,
  onDone,
  onSelectAll,
  onDownload,
  onCopyTo,
  onMoveTo,
  onDelete,
}: {
  count: number;
  onDone: () => void;
  onSelectAll: () => void;
  onDownload: () => void;
  /** Only where the host can copy. */
  onCopyTo?: () => void;
  onMoveTo: () => void;
  onDelete: () => void;
}) {
  return (
    <ToolRow
      start={
        <IconButton
          icon={XIcon}
          label={tr("fileManager.done")}
          onPress={onDone}
        />
      }
      end={
        <>
          <IconButton
            icon={CheckboxIcon}
            label={tr("fileManager.selectAll")}
            onPress={onSelectAll}
          />
          <IconButton
            icon={DownloadIcon}
            label={tr("fileManager.download")}
            disabled={!count}
            onPress={onDownload}
          />
          {onCopyTo ? (
            <IconButton
              icon={CopyIcon}
              label={tr("fileManager.copyTo")}
              disabled={!count}
              onPress={onCopyTo}
            />
          ) : null}
          <IconButton
            icon={FileMovedIcon}
            label={tr("fileManager.moveTo")}
            disabled={!count}
            onPress={onMoveTo}
          />
          <IconButton
            icon={TrashIcon}
            label={tr("fileManager.delete2")}
            disabled={!count}
            onPress={onDelete}
          />
        </>
      }
    >
      <Text weight="strong" className="text-normal">
        {tr("fileManager.selectedCount", { count })}
      </Text>
    </ToolRow>
  );
}

/** The path and the folder's tools, or the search box. */
export function PathToolbar({
  path,
  onNavigate,
  searching,
  query,
  onQuery,
  onSearch,
  onCloseSearch,
  pasteCount,
  onPaste,
  addItems,
  moreItems,
}: {
  path: string;
  onNavigate: (path: string) => void;
  searching: boolean;
  query: string;
  onQuery: (query: string) => void;
  onSearch: () => void;
  onCloseSearch: () => void;
  /** What was cut or copied, 0 for nothing. */
  pasteCount: number;
  onPaste: () => void;
  addItems: MenuItem[];
  moreItems: MenuItem[];
}) {
  return (
    <ActionRow
      fit
      end={
        searching ? (
          <IconButton
            icon={XIcon}
            label={tr("fileManager.closeSearch")}
            onPress={onCloseSearch}
          />
        ) : (
          <View className="-mr-2 flex-row items-center">
            {pasteCount ? (
              <IconButton
                icon={PasteIcon}
                label={tr("fileManager.paste", { count: pasteCount })}
                active
                onPress={onPaste}
              />
            ) : null}
            <IconButton
              icon={SearchIcon}
              label={tr("fileManager.search")}
              onPress={onSearch}
            />
            <MenuButton
              icon={PlusIcon}
              label={tr("fileManager.add")}
              items={addItems}
            />
            <MenuButton label={tr("fileManager.more")} items={moreItems} />
          </View>
        )
      }
    >
      {searching ? (
        <SearchBox
          autoFocus
          value={query}
          onChangeText={onQuery}
          placeholder={tr("fileManager.filterByName")}
          className="flex-1"
        />
      ) : (
        <Breadcrumbs path={path} onNavigate={onNavigate} />
      )}
    </ActionRow>
  );
}
