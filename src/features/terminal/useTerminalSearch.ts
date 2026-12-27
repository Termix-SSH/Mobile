import { useCallback, useState, type RefObject } from "react";
import type { TerminalSearchResult } from "@/modules/termix-terminal";
import type { TerminalViewApi } from "./TerminalView";

export function useTerminalSearch(
  nativeRef: RefObject<TerminalViewApi | null>,
) {
  // Find in the terminal, opened by a key row key, the menu or Ctrl+F.
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchResult, setSearchResult] = useState<TerminalSearchResult>({
    total: 0,
    index: -1,
  });
  const closeSearch = useCallback(() => {
    setSearchOpen(false);
    setSearchResult({ total: 0, index: -1 });
    nativeRef.current?.clearSearch();
  }, []);

  return {
    searchOpen,
    setSearchOpen,
    searchResult,
    setSearchResult,
    closeSearch,
  };
}
