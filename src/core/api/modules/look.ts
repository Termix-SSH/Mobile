import { isAxiosError } from "axios";
import { isHtmlPayload } from "@/core/api/http";
import { readServerLook, type ServerLook } from "@/core/look/server-look";
import type { AccountClient } from "../AccountClient";

/** The theme and accent the user has on this server. */
export function createLookApi(c: AccountClient) {
  /** Null when an older server has no such route. */
  async function read(path: string): Promise<unknown> {
    try {
      const { data } = await c.http.auth.get(path);
      return isHtmlPayload(data) ? null : data;
    } catch (error) {
      if (isAxiosError(error) && error.response?.status === 404) return null;
      throw error;
    }
  }

  /** Null when the server keeps no look. Throws when it can't be reached. */
  async function get(): Promise<ServerLook | null> {
    const [prefs, look] = await Promise.all([
      read("/user-preferences"),
      read("/user-preferences/look"),
    ]);
    if (!prefs && !look) return null;
    return readServerLook(prefs, look);
  }

  return { get };
}

export type LookApi = ReturnType<typeof createLookApi>;
