import { TableHead } from "@/ui";
import { t as tr } from "@/i18n";
import type { SortBy } from "../utils/fileUtils";
import { FILE_COLUMNS, rowInset } from "./FileRow";

/** The column names of the wide view. */
export function FileTableHead({
  selecting,
  sortBy,
  sortOrder,
  onSort,
}: {
  selecting: boolean;
  sortBy: SortBy;
  sortOrder: "asc" | "desc";
  onSort: (by: SortBy) => void;
}) {
  return (
    <TableHead
      columns={[
        { id: "name", label: tr("fileManager.name") },
        {
          id: "size",
          label: tr("fileManager.size"),
          width: FILE_COLUMNS.size,
        },
        {
          id: "modified",
          label: tr("fileManager.date"),
          width: FILE_COLUMNS.modified,
        },
        {
          id: "mode",
          label: tr("fileManager.permissions"),
          width: FILE_COLUMNS.mode,
          sorts: false,
        },
        {
          id: "owner",
          label: tr("fileManager.propertiesView.owner"),
          width: FILE_COLUMNS.owner,
          sorts: false,
        },
      ]}
      inset={rowInset(selecting)}
      sort={{ by: sortBy, order: sortOrder }}
      onSort={(id) => onSort(id as SortBy)}
    />
  );
}
