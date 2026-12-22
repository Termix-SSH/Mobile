// Where account databases live. iOS keeps them in Library, since the
// Documents folder shows in the Files app (file sharing is on for downloads).

const DB_SUFFIXES = ["", "-wal", "-shm"];

const library = (defaultDirectory: string, folder: string) =>
  defaultDirectory.replace(/\/Documents\/SQLite\/?$/, `/Library/${folder}`);

/**
 * The database folder in Library for expo-sqlite's default Documents/SQLite.
 * No spaces or percent signs: expo-sqlite reads the path as a URL on iOS.
 */
export function libraryDatabaseDirectory(defaultDirectory: string): string {
  return library(defaultDirectory, "SQLite");
}

/**
 * Folders older versions used, the newest first. 2.0 and 2.1 asked for
 * "Application Support" and expo-sqlite made a folder with "%20" in its name.
 */
export function oldDatabaseDirectories(defaultDirectory: string): string[] {
  return [
    library(defaultDirectory, "Application%20Support/SQLite"),
    defaultDirectory,
  ];
}

/** A path as the file URL expo-file-system wants. */
export function fileUrl(path: string): string {
  return `file://${path.split("/").map(encodeURIComponent).join("/")}`;
}

/** The files SQLite keeps for one database. */
export function databaseFiles(name: string): string[] {
  return DB_SUFFIXES.map((suffix) => `${name}${suffix}`);
}

export interface FileOps {
  exists(path: string): boolean;
  move(from: string, to: string): Promise<void>;
}

/**
 * Moves one database and its WAL files from `from` to `to`, once. The three
 * files move together: if one fails, the moved ones go back and the old
 * folder keeps working. Nothing happens when the new folder already has it.
 */
export async function moveDatabase(
  name: string,
  from: string,
  to: string,
  ops: FileOps,
): Promise<"moved" | "kept" | "none"> {
  if (from === to || ops.exists(`${to}/${name}`)) return "none";
  if (!ops.exists(`${from}/${name}`)) return "none";
  const moved: string[] = [];
  try {
    for (const file of databaseFiles(name)) {
      if (!ops.exists(`${from}/${file}`)) continue;
      await ops.move(`${from}/${file}`, `${to}/${file}`);
      moved.push(file);
    }
    return "moved";
  } catch {
    for (const file of moved.reverse()) {
      await ops.move(`${to}/${file}`, `${from}/${file}`).catch(() => {});
    }
    return "kept";
  }
}
