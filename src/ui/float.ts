import { useThemeColor } from "@/contexts/ThemeContext";

/** The look of everything that floats. Only these have a shadow. */
export const FLOAT = "border border-line bg-frame";

export function useFloatShadow(kind: "menu" | "dialog"): { boxShadow: string } {
  return { boxShadow: useThemeColor()(`shadow-${kind}`) };
}
