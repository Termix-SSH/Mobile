import { useMemo } from "react";
import { useThemeColor } from "@/contexts/ThemeContext";

/** The page color under a web view, so it never flashes white while loading. */
export function useWebTint(): { color: string; style: object } {
  const color = useThemeColor()("content");
  return useMemo(() => ({ color, style: { backgroundColor: color } }), [color]);
}
