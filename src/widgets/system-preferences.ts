import AsyncStorage from "@react-native-async-storage/async-storage";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, utf8ToBytes } from "@noble/hashes/utils.js";
import type { Snippet } from "@/types";
import { APP_LOCK_ENABLED_KEY } from "@/core/lock/keys";

/** What iOS may show and do with your hosts outside the app. */
export interface SystemPreferences {
  /** Open sessions and transfers on the lock screen and Dynamic Island. */
  liveActivity: boolean;
  /** Hosts in the phone's own search. */
  spotlight: boolean;
  /** With App Lock on, names stay out of both of them unless this is on. */
  namesWithLock: boolean;
  /** Snippets Shortcuts may run without asking: id to a hash of the command. */
  allowedSnippets: Record<string, string>;
}

export const DEFAULT_SYSTEM_PREFERENCES: SystemPreferences = {
  liveActivity: true,
  spotlight: true,
  namesWithLock: false,
  allowedSnippets: {},
};

const STORAGE_KEY = "systemPreferences";
let cached: SystemPreferences | null = null;
const listeners = new Set<(prefs: SystemPreferences) => void>();

function normalize(value: unknown): SystemPreferences {
  const raw = (value ?? {}) as Partial<Record<keyof SystemPreferences, any>>;
  const pick = (key: "liveActivity" | "spotlight" | "namesWithLock") =>
    typeof raw[key] === "boolean" ? raw[key] : DEFAULT_SYSTEM_PREFERENCES[key];
  return {
    liveActivity: pick("liveActivity"),
    spotlight: pick("spotlight"),
    namesWithLock: pick("namesWithLock"),
    allowedSnippets: Object.fromEntries(
      Object.entries(raw.allowedSnippets ?? {}).filter(
        (e): e is [string, string] => typeof e[1] === "string",
      ),
    ),
  };
}

export async function loadSystemPreferences(): Promise<SystemPreferences> {
  if (cached) return cached;
  let stored: unknown = null;
  try {
    stored = JSON.parse((await AsyncStorage.getItem(STORAGE_KEY)) ?? "null");
  } catch {
    // Unreadable counts as never set.
  }
  cached ??= normalize(stored);
  return cached;
}

export async function saveSystemPreferences(
  patch: Partial<SystemPreferences>,
): Promise<SystemPreferences> {
  const next = normalize({ ...(await loadSystemPreferences()), ...patch });
  cached = next;
  listeners.forEach((l) => l(next));
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
  return next;
}

export function onSystemPreferences(
  listener: (prefs: SystemPreferences) => void,
): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export async function appLockOn(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(APP_LOCK_ENABLED_KEY)) === "true";
  } catch {
    // Not knowing hides the names.
    return true;
  }
}

/** Host names may be on the lock screen and in the phone's search. */
export function namesAllowed(prefs: SystemPreferences, lock: boolean): boolean {
  return !lock || prefs.namesWithLock;
}

const commandHash = (snippet: Pick<Snippet, "content">) =>
  bytesToHex(sha256(utf8ToBytes(snippet.content ?? "")));

/** Editing the command takes the permission back. */
export function isSnippetAllowed(
  prefs: SystemPreferences,
  snippet: Pick<Snippet, "id" | "content">,
): boolean {
  return prefs.allowedSnippets[String(snippet.id)] === commandHash(snippet);
}

export async function allowSnippet(
  snippet: Pick<Snippet, "id" | "content">,
  allowed: boolean,
): Promise<SystemPreferences> {
  const { allowedSnippets } = await loadSystemPreferences();
  const next = { ...allowedSnippets };
  if (allowed) next[String(snippet.id)] = commandHash(snippet);
  else delete next[String(snippet.id)];
  return saveSystemPreferences({ allowedSnippets: next });
}
