import { useCallback, useEffect, useRef, useState } from "react";
import { SHOWCASE } from "@/showcase/enabled";
import { onShowcaseRequest } from "@/showcase/requests";
import { useSessionKeyboard } from "./useSessionKeyboard";
import type { TabRefs } from "./useTabRefs";

/** Snippets and history come up from the bottom, over a tab. */
export function useSideList({
  tabRefs,
  keys,
  setMenuFor,
}: {
  tabRefs: TabRefs;
  keys: ReturnType<typeof useSessionKeyboard>;
  setMenuFor: (sessionId: string | null) => void;
}) {
  const { keyboard, activeIdRef, keyboardUpRef } = keys;
  const [sideList, setSideList] = useState<{
    id: string;
    sessionId: string;
  } | null>(null);
  const sideListTookKeyboard = useRef(false);
  const openSideList = useCallback(
    (id: string, sessionId: string | null = activeIdRef.current) => {
      if (!sessionId) return;
      sideListTookKeyboard.current = keyboardUpRef.current;
      keyboard("blur");
      setSideList({ id, sessionId });
    },
    [keyboard, setSideList, activeIdRef, keyboardUpRef],
  );
  const closeSideList = useCallback(() => {
    setSideList(null);
    if (!sideListTookKeyboard.current) return;
    sideListTookKeyboard.current = false;
    setTimeout(() => keyboard("focus"), 100);
  }, [keyboard, setSideList]);

  useEffect(() => {
    if (!SHOWCASE) return;
    const off = [
      onShowcaseRequest("menu", setMenuFor),
      onShowcaseRequest("sideList", (id) => openSideList(id)),
    ];
    return () => off.forEach((f) => f());
  }, [openSideList, setMenuFor]);

  // Key row commands: "panel.<id>" opens a side list, the rest go to the tab.
  const handleKeyCommand = useCallback(
    (id: string) => {
      if (id.startsWith("panel.")) {
        openSideList(id.slice("panel.".length));
        return;
      }
      const handle = activeIdRef.current
        ? tabRefs.current[activeIdRef.current]?.current
        : null;
      handle?.command?.(id);
    },
    [openSideList, activeIdRef, tabRefs],
  );

  return {
    sideList,
    setSideList,
    openSideList,
    closeSideList,
    handleKeyCommand,
  };
}
