import { useSyncExternalStore } from "react";
import { cleanAccent } from "@/constants/accent";
import {
  BUILTIN_THEMES,
  DEFAULT_THEME,
  isThemeId,
  resolveTheme,
  themeFromFile,
  withAccent,
  type AppTheme,
  type ThemeId,
} from "@/constants/theme";
import { accounts } from "@/core/accounts";
import { plainStore } from "@/core/storage/kv";
import { readCachedLook, type ServerLook } from "./server-look";

/** Same keys as before 2.2, so a theme or accent picked then stays. */
const THEME_KEY = "termix-theme";
const ACCENT_KEY = "termix-accent";
/** The server's last look, in each account's own storage. */
export const LOOK_CACHE_KEY = "look";

/** Saved as the accent when the user wants the theme's own on this phone. */
export const THEME_ACCENT = "theme";

export interface LookState {
  /** The theme picked on this phone, or null to follow the server. */
  theme: ThemeId | null;
  /** The accent picked here, THEME_ACCENT, or null to follow the server. */
  accent: string | null;
  /** The look of the active account's server, when it has one. */
  server: ServerLook | null;
}

const EMPTY: LookState = { theme: null, accent: null, server: null };

let state: LookState = EMPTY;
let loading: Promise<void> | null = null;
/** The account `state.server` belongs to. */
let following: string | null = null;
let unsubscribe: (() => void) | null = null;
const listeners = new Set<() => void>();

function set(patch: Partial<LookState>) {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
}

export function getLookState(): LookState {
  return state;
}

const cleanAccentChoice = (value: unknown): string | null =>
  value === THEME_ACCENT ? THEME_ACCENT : cleanAccent(value);

/** Reads the picks and the last server look from storage, once. */
export function loadLook(): Promise<void> {
  loading ??= (async () => {
    const [theme, accent] = await Promise.all([
      plainStore.get(THEME_KEY),
      plainStore.get(ACCENT_KEY),
    ]);
    // A pick made while this was reading wins.
    set({
      theme: state.theme ?? (isThemeId(theme) ? theme : null),
      accent: state.accent ?? cleanAccentChoice(accent),
    });
    await accounts.init().catch(() => {});
    unsubscribe ??= accounts.subscribe(
      () => void followAccount(accounts.active().id),
    );
    await followAccount(accounts.active().id);
  })().catch(() => {});
  return loading;
}

/** Shows the last known look of an account's server. */
async function followAccount(accountId: string): Promise<void> {
  if (following === accountId) return;
  following = accountId;
  const before = state.server;
  const saved = await accounts
    .client(accountId)
    ?.storage.data.getJson(LOOK_CACHE_KEY)
    .catch(() => null);
  // The server may have answered while this was reading.
  if (following !== accountId || state.server !== before) return;
  set({ server: readCachedLook(saved) });
}

/**
 * Asks the active account's server for its look and keeps it for the next
 * start. A server that can't be reached leaves the last one.
 */
export async function refreshServerLook(): Promise<void> {
  await loadLook();
  const accountId = accounts.active().id;
  const client = accounts.client(accountId);
  if (!client?.isAuthenticated()) return;
  let look: ServerLook | null;
  try {
    look = await client.api.look.get();
  } catch {
    return;
  }
  // Unlinked while we asked: nothing may be written back for it.
  if (!accounts.find(accountId)) return;
  if (look) await client.storage.data.setJson(LOOK_CACHE_KEY, look);
  else await client.storage.data.remove(LOOK_CACHE_KEY);
  if (following !== accountId) return;
  if (JSON.stringify(look) !== JSON.stringify(state.server))
    set({ server: look });
}

/** Picks a theme on this phone. Null follows the server again. */
export async function setThemeChoice(theme: ThemeId | null): Promise<void> {
  set({ theme });
  if (theme) await plainStore.set(THEME_KEY, theme);
  else await plainStore.remove(THEME_KEY);
}

/** Picks an accent, THEME_ACCENT, or null to follow the server again. */
export async function setAccentChoice(value: string | null): Promise<void> {
  const accent = cleanAccentChoice(value);
  if (value && !accent) return;
  set({ accent });
  if (accent) await plainStore.set(ACCENT_KEY, accent);
  else await plainStore.remove(ACCENT_KEY);
}

/** The theme and accent to draw, from the picks, then the server. */
export function resolveLook(
  look: LookState,
  systemScheme: string | null | undefined,
): AppTheme {
  const file = look.theme ? undefined : look.server?.file;
  const theme = file
    ? themeFromFile(file)
    : BUILTIN_THEMES[
        resolveTheme(
          look.theme ?? look.server?.theme ?? DEFAULT_THEME,
          systemScheme,
        )
      ];
  const accent =
    look.accent === THEME_ACCENT
      ? null
      : (look.accent ?? look.server?.accent ?? null);
  return withAccent(theme, accent);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useLookState(): LookState {
  return useSyncExternalStore(subscribe, getLookState, getLookState);
}

/** For tests. */
export function resetLook(): void {
  loading = null;
  following = null;
  unsubscribe?.();
  unsubscribe = null;
  set(EMPTY);
}
