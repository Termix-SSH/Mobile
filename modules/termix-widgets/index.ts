/**
 * TermixWidgets - thin bridge to the native home-screen widget hosts.
 *
 * The app hands the native side one JSON string (see src/widgets/types.ts for
 * the contract); the native side persists it in shared storage (App Group on
 * iOS, SharedPreferences on Android) and asks the widget host to redraw.
 *
 * Every export is a no-op when the native module is unavailable - Expo Go, web,
 * and older dev clients all fall into that bucket - so callers never need to
 * guard by platform.
 */

import { requireOptionalNativeModule } from "expo-modules-core";

interface TermixWidgetsNativeModule {
  /** False on platforms/OS versions where widgets can't be hosted. */
  readonly isSupported: boolean;
  /** Shared-storage container id, exposed for diagnostics. */
  readonly containerId: string;
  setSnapshot(json: string): Promise<void>;
  clearSnapshot(): Promise<void>;
  reloadWidgets(): Promise<void>;
  setPowerSnapshot?(json: string): Promise<void>;
  setPowerAccess?(accountId: string, json: string | null): Promise<void>;
  clearPower?(): Promise<void>;
  setSystemList?(json: string | null): Promise<void>;
  /** iPhone only, like everything below. */
  setSpotlight?(json: string): Promise<void>;
  showActivity?(json: string, staleAt: number): Promise<boolean>;
  endActivity?(): Promise<void>;
  activityNow?(): string | null;
  takeRequests?(): string;
  finishRequest?(id: string, json: string): void;
  addListener?(event: "onRequest", cb: () => void): { remove(): void };
}

const NativeModule =
  requireOptionalNativeModule<TermixWidgetsNativeModule>("TermixWidgets");

/**
 * Whether home-screen widgets can be driven on this device/build.
 * Note this is about the *native module* being present - the user may still
 * have zero widgets placed on their home screen, which we can't detect.
 */
export const isWidgetSupported: boolean = NativeModule?.isSupported ?? false;

/**
 * Publishes a snapshot and refreshes every placed widget.
 * Resolves to true when the payload reached the native side.
 */
export async function setWidgetSnapshotJson(json: string): Promise<boolean> {
  if (!NativeModule) return false;
  await NativeModule.setSnapshot(json);
  return true;
}

/** Wipes the stored snapshot - widgets fall back to their signed-out state. */
export async function clearWidgetSnapshot(): Promise<boolean> {
  if (!NativeModule) return false;
  await NativeModule.clearSnapshot();
  return true;
}

/** Asks the widget host to redraw without changing the stored payload. */
export async function reloadWidgets(): Promise<boolean> {
  if (!NativeModule) return false;
  await NativeModule.reloadWidgets();
  return true;
}

/**
 * Publishes the Power widget's device list. Saved access of servers with no
 * device left in it is dropped on the native side.
 */
export async function setPowerSnapshotJson(json: string): Promise<boolean> {
  if (!NativeModule?.setPowerSnapshot) return false;
  await NativeModule.setPowerSnapshot(json);
  return true;
}

/** Saves (or with null removes) how the Power widget reaches one server. */
export async function setPowerAccessJson(
  accountId: string,
  json: string | null,
): Promise<boolean> {
  if (!NativeModule?.setPowerAccess) return false;
  await NativeModule.setPowerAccess(accountId, json);
  return true;
}

/** Removes every Power widget device and saved access. */
export async function clearPowerWidget(): Promise<boolean> {
  if (!NativeModule?.clearPower) return false;
  await NativeModule.clearPower();
  return true;
}

/**
 * Publishes every host and snippet for the Shortcuts, Control Center and quick
 * tile pickers. Null forgets them, with the tile's choice.
 */
export async function setSystemListJson(json: string | null): Promise<boolean> {
  if (!NativeModule?.setSystemList) return false;
  await NativeModule.setSystemList(json);
  return true;
}

export const isSpotlightSupported = !!NativeModule?.setSpotlight;

/** Replaces every host in the phone's search with these. */
export async function setSpotlightJson(json: string): Promise<boolean> {
  if (!NativeModule?.setSpotlight) return false;
  await NativeModule.setSpotlight(json);
  return true;
}

export const isLiveActivitySupported = !!NativeModule?.showActivity;

/** Starts the Live Activity or changes it. `staleAt` is in epoch millis. */
export async function showLiveActivity(
  json: string,
  staleAt: number,
): Promise<boolean> {
  return (await NativeModule?.showActivity?.(json, staleAt)) ?? false;
}

export async function endLiveActivity(): Promise<void> {
  await NativeModule?.endActivity?.();
}

/** What iOS shows right now, or null. The showcase checks it. */
export function liveActivityNow(): unknown {
  return JSON.parse(NativeModule?.activityNow?.() ?? "null");
}

/** What Shortcuts, Control Center or the phone's search asked the app to do. */
export interface SystemRequest {
  id: string;
  kind: "connect" | "run";
  hostId: number;
  snippetId?: number;
  /** Epoch millis it was asked. */
  at: number;
}

/** The requests nobody has taken yet. Each comes once. */
export function takeSystemRequests(): SystemRequest[] {
  try {
    const list = JSON.parse(NativeModule?.takeRequests?.() || "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

/** Gives a shortcut its answer. */
export function finishSystemRequest(
  id: string,
  result: { ok: boolean; output: string; error?: string },
): void {
  NativeModule?.finishRequest?.(id, JSON.stringify(result));
}

export function addSystemRequestListener(cb: () => void): () => void {
  const sub = NativeModule?.addListener?.("onRequest", cb);
  return () => sub?.remove();
}
