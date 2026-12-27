import { itemMenu, moreMenu } from "@/features/file-manager/file-menus";
import { nameDialogCopy } from "@/features/file-manager/name-dialog";
import type { FileEntry } from "@/features/file-manager/backend/types";

const file: FileEntry = {
  name: "a.txt",
  path: "/srv/a.txt",
  type: "file",
  size: 1,
  mtime: null,
  mode: 0o644,
};
const actions = new Proxy({} as any, { get: () => jest.fn() });
const ids = (items: { id: string }[]) => items.map((i) => i.id);

test("a folder has no share or open with, and links only where they work", () => {
  const folder = { ...file, type: "directory" as const };
  const menu = ids(itemMenu(folder, true, { ...actions, makeLink: undefined }));
  expect(menu).not.toContain("share");
  expect(menu).not.toContain("openWith");
  expect(menu).not.toContain("link");
  expect(ids(itemMenu(file, true, { makeLink: jest.fn() } as any))).toEqual(
    expect.arrayContaining(["share", "openWith", "link"]),
  );
});

test("delete says trash only where there is one", () => {
  const label = (trash: boolean) =>
    itemMenu(file, trash, actions).at(-1)!.label;
  expect(label(true)).toBe("Move to trash");
  expect(label(false)).toBe("Delete");
});

test("places are in the menu only on a narrow view", () => {
  const base = {
    sortBy: "name" as const,
    sortOrder: "asc" as const,
    showHidden: false,
    onPlaces: jest.fn(),
    onRefresh: jest.fn(),
    onSelect: jest.fn(),
    onTransfers: jest.fn(),
    onFolderProperties: jest.fn(),
    onSort: jest.fn(),
    onToggleHidden: jest.fn(),
  };
  expect(ids(moreMenu({ ...base, wide: false }))).toContain("places");
  const wide = ids(moreMenu({ ...base, wide: true }));
  expect(wide).not.toContain("places");
  expect(wide).not.toContain("trash");
});

test("the name sheet suggests a name from the entry", () => {
  expect(
    nameDialogCopy({ kind: "rename", entry: file }, "/srv").defaultValue,
  ).toBe("a.txt");
  expect(
    nameDialogCopy({ kind: "link", entry: file }, "/srv").defaultValue,
  ).toBe("a.txt-link");
  expect(nameDialogCopy({ kind: "newFile" }, "/srv").defaultValue).toBe("");
});
