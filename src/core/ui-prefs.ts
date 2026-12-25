import { useSyncExternalStore } from "react";
import { plainStore } from "@/core/storage/kv";
import { t } from "@/i18n";

/** Device wide settings that are not themes: text size, row density and the screen. */
export type TextSize = "small" | "default" | "large";
export type Density = "comfortable" | "compact";

export interface UiPrefs {
  textSize: TextSize;
  density: Density;
  /** The screen stays on while a session is open. */
  keepScreenOn: boolean;
}

export const TEXT_SIZES: { id: TextSize; label: string; scale: number }[] = [
  { id: "small", label: t("core.uiPrefs.small"), scale: 0.9 },
  { id: "default", label: t("core.uiPrefs.default"), scale: 1 },
  { id: "large", label: t("core.uiPrefs.large"), scale: 1.15 },
];

export const DENSITIES: { id: Density; label: string }[] = [
  { id: "comfortable", label: t("core.uiPrefs.comfortable") },
  { id: "compact", label: t("core.uiPrefs.compact") },
];

const KEY = "ui.prefs";
const DEFAULTS: UiPrefs = {
  textSize: "default",
  density: "comfortable",
  keepScreenOn: false,
};

let current: UiPrefs = DEFAULTS;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

export function textScale(size: TextSize): number {
  return TEXT_SIZES.find((s) => s.id === size)?.scale ?? 1;
}

export function getUiPrefs(): UiPrefs {
  return current;
}

export async function loadUiPrefs(): Promise<void> {
  const saved = await plainStore.getJson<Partial<UiPrefs>>(KEY);
  const next: UiPrefs = {
    textSize: TEXT_SIZES.some((s) => s.id === saved?.textSize)
      ? (saved!.textSize as TextSize)
      : DEFAULTS.textSize,
    density: DENSITIES.some((d) => d.id === saved?.density)
      ? (saved!.density as Density)
      : DEFAULTS.density,
    keepScreenOn: saved?.keepScreenOn === true,
  };
  current = next;
  emit();
}

export async function setUiPrefs(patch: Partial<UiPrefs>): Promise<void> {
  current = { ...current, ...patch };
  emit();
  await plainStore.setJson(KEY, current);
}

/** For tests. */
export function resetUiPrefs(): void {
  current = DEFAULTS;
  emit();
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

export function useUiPrefs(): UiPrefs {
  return useSyncExternalStore(subscribe, getUiPrefs, getUiPrefs);
}
