import { createContext, useContext } from "react";
import { useUiPrefs } from "@/core/ui-prefs";

/** True inside padding that rows reach through to touch the box's sides. */
export const PaddedBox = createContext(false);

/** Classes that make a row as wide as the box it is in. */
export function useRowBleed(): string {
  return useContext(PaddedBox) ? "-mx-3 px-3" : "";
}

/** The least height of a row, lower with compact density. */
export function useRowHeight(): string {
  return useUiPrefs().density === "compact" ? "min-h-tool-row" : "min-h-touch";
}
