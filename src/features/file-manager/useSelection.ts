import { useCallback, useState } from "react";
import type { FileEntry } from "./backend/types";

/** The rows picked for a bulk action. */
export function useSelection() {
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const toggle = (entry: FileEntry) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(entry.path)) next.delete(entry.path);
      else next.add(entry.path);
      return next;
    });

  const endSelect = useCallback(() => {
    setSelecting(false);
    setSelected(new Set());
  }, []);

  return {
    selecting,
    setSelecting,
    selected,
    setSelected,
    toggle,
    endSelect,
  };
}
