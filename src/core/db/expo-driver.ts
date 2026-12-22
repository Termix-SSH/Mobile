import { drizzle } from "drizzle-orm/expo-sqlite";
import { Platform } from "react-native";
import { Directory, File } from "expo-file-system";
import {
  addDatabaseChangeListener,
  defaultDatabaseDirectory,
  deleteDatabaseSync,
  openDatabaseSync,
} from "expo-sqlite";
import { AppError } from "@/core/errors";
import type { DbDriver, SqlValue } from "./driver";
import {
  databaseFiles,
  fileUrl,
  libraryDatabaseDirectory,
  moveDatabase,
  oldDatabaseDirectories,
} from "./location";
import * as schema from "./schema";
import { t } from "@/i18n";

// iOS keeps the files out of Documents, which the Files app shows.
const IOS = Platform.OS === "ios";
const DIRECTORY = IOS
  ? libraryDatabaseDirectory(String(defaultDatabaseDirectory))
  : undefined;
const OLD_DIRECTORIES = IOS
  ? oldDatabaseDirectories(String(defaultDatabaseDirectory))
  : [];

// Files whose move failed stay in the old folder for this run.
const fallback = new Map<string, string>();

const fileOps = {
  exists: (path: string) => new File(fileUrl(path)).exists,
  move: (from: string, to: string) =>
    new File(fileUrl(from)).move(new File(fileUrl(to))),
};

/** expo-sqlite built with SQLCipher (app.json `useSQLCipher`). */
export const expoDriver: DbDriver | null = {
  async prepare(name) {
    if (!DIRECTORY) return;
    try {
      new Directory(fileUrl(DIRECTORY)).create({
        intermediates: true,
        idempotent: true,
      });
    } catch {
      // The moves below fail too, and the files stay where they are.
    }
    // A failed move leaves the files where they are, and this run opens them
    // from there.
    for (const old of OLD_DIRECTORIES) {
      const result = await moveDatabase(name, old, DIRECTORY, fileOps);
      if (result === "none") continue;
      if (result === "kept") fallback.set(name, old);
      return;
    }
  },
  open(name, keyHex) {
    const sqlite = openDatabaseSync(
      name,
      { enableChangeListener: true },
      fallback.get(name) ?? DIRECTORY,
    );
    try {
      // Raw key form, so SQLCipher skips its own key derivation.
      sqlite.execSync(`PRAGMA key = "x'${keyHex}'"`);
      // PRAGMA key does nothing without SQLCipher, so prove it is there.
      const cipher = sqlite.getFirstSync<{ cipher_version: string }>(
        "PRAGMA cipher_version",
      );
      if (!cipher?.cipher_version) {
        throw new AppError(
          t("db.expoDriver.thisBuildCanTEncrypt"),
          "DB_NOT_ENCRYPTED",
        );
      }
      sqlite.execSync("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
    } catch (error) {
      sqlite.closeSync();
      throw error;
    }
    return {
      db: drizzle(sqlite, { schema }),
      path: sqlite.databasePath,
      raw: {
        exec: (sql) => sqlite.execSync(sql),
        get: <T>(sql: string) => sqlite.getFirstSync<T>(sql) ?? undefined,
        all: <T>(sql: string, params: SqlValue[] = []) =>
          sqlite.getAllSync<T>(sql, params),
        run: (sql, params = []) => {
          sqlite.runSync(sql, params);
        },
        transaction: (fn) => sqlite.withTransactionSync(fn),
        close: () => sqlite.closeSync(),
      },
    };
  },
  remove(name) {
    try {
      deleteDatabaseSync(name, fallback.get(name) ?? DIRECTORY);
    } catch {
      // Not in that folder.
    }
    for (const dir of OLD_DIRECTORIES) {
      for (const file of databaseFiles(name)) {
        const old = new File(fileUrl(`${dir}/${file}`));
        if (old.exists) old.delete();
      }
    }
    fallback.delete(name);
  },
  onChange(listener) {
    const sub = addDatabaseChangeListener((event) =>
      listener(event.databaseName, event.tableName),
    );
    return () => sub.remove();
  },
};
