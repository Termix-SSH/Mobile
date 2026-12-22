import { useCallback, useEffect, useRef, type RefObject } from "react";
import type { HostConnection } from "@/core/transport";

/** Connects at the view's first real size, and passes later sizes on. */
export function useFirstConnect({
  connRef,
  sizeRef,
  connectedOnce,
  restored,
  isVisible,
}: {
  connRef: RefObject<HostConnection | null>;
  sizeRef: RefObject<{ cols: number; rows: number } | null>;
  connectedOnce: RefObject<boolean>;
  restored: boolean | undefined;
  isVisible: boolean;
}) {
  // A restored tab that isn't shown waits, so a launch doesn't open them all at once.
  const deferConnect = useRef(!!restored && !isVisible);
  // A new surface reports a placeholder size first, then its real one a frame later.
  // The first connect waits for that, so the shell never starts at the wrong size.
  const connectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (connectTimer.current) clearTimeout(connectTimer.current);
    },
    [],
  );
  const handleResize = useCallback((cols: number, rows: number) => {
    sizeRef.current = { cols, rows };
    if (connectedOnce.current) {
      connRef.current?.resize(cols, rows);
      return;
    }
    if (deferConnect.current || connectTimer.current) return;
    connectTimer.current = setTimeout(() => {
      connectTimer.current = null;
      const size = sizeRef.current;
      if (!size || connectedOnce.current || deferConnect.current) return;
      connectedOnce.current = true;
      connRef.current?.connect(size.cols, size.rows);
    }, 50);
  }, []);
  useEffect(() => {
    if (!isVisible || !deferConnect.current) return;
    deferConnect.current = false;
    const size = sizeRef.current;
    if (size && !connectedOnce.current) {
      connectedOnce.current = true;
      connRef.current?.connect(size.cols, size.rows);
    }
  }, [isVisible]);

  return handleResize;
}
