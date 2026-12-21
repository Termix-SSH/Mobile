/**
 * The accent color someone picks over any theme. Port of core's
 * src/ui/theme/accent.ts.
 */

import { contrastRatio, hexToRgbTriplet } from "./contrast";
import { cleanColor } from "./theme-file";
import type { TokenValue } from "./theme-tokens";

/** The swatches of the accent picker, same as core's Look page. */
export const ACCENT_SWATCHES = [
  "#3574f0",
  "#6d5bd0",
  "#a855f7",
  "#db4c8f",
  "#e5484d",
  "#f59145",
  "#d4a72c",
  "#2da44e",
  "#14a3a3",
] as const;

/** An accent color: #rrggbb only. Anything else means no accent. */
export function cleanAccent(value: unknown): string | null {
  const color = cleanColor(value);
  return color && color.length === 7 ? color : null;
}

/**
 * White marks on the accent when they show well enough for a check mark
 * or an icon (3 to 1), else whichever of black and white reads better.
 */
export function markOn(accent: string): string {
  const color = hexToRgbTriplet(accent) ?? "0 0 0";
  const white = contrastRatio(color, "255 255 255");
  if (white >= 3) return "#ffffff";
  return white >= contrastRatio(color, "0 0 0") ? "#ffffff" : "#000000";
}

/** The tokens an accent sets: the accent, its marks and the focus ring. */
export function accentTokens(
  accent: string | null | undefined,
): Record<string, TokenValue> {
  const color = cleanAccent(accent);
  if (!color) return {};
  return { accent: color, "accent-fg": markOn(color), focus: color };
}
