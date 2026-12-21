import { createContext, useContext } from "react";
import { useUiPrefs } from "@/core/ui-prefs";

/**
 * The padding a row is in: "rows" is side padding only, which rows reach
 * through to touch the box's sides, and "form" also has space between its
 * parts, where a row needs no line or padding of its own.
 */
export const PaddedBox = createContext<"rows" | "form" | null>(null);

/** Which of the two a body's padding classes are. */
export function paddingOf(className: string): "rows" | "form" | null {
  if (/(^|\s)p-3(\s|$)/.test(className)) return "form";
  return /(^|\s)px-3(\s|$)/.test(className) ? "rows" : null;
}

/** Side, padding and line classes of a setting row in its box. */
export function useRowBox(last?: boolean): string {
  const box = useContext(PaddedBox);
  if (box === "form") return "";
  return `py-2 ${box ? "-mx-3 px-3" : ""} ${last ? "" : "border-b border-line"}`;
}

/** The least height of a row, lower with compact density. */
export function useRowHeight(): string {
  return useUiPrefs().density === "compact" ? "min-h-tool-row" : "min-h-touch";
}
