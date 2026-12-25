import { useCallback, useEffect, useRef } from "react";

/**
 * For loads that can overlap. `const live = begin()` before the request, and
 * after it `if (!live()) return`: false once a newer load began or the screen
 * is gone, so an old answer never replaces a new one.
 */
export function useLatest(): () => () => boolean {
  const run = useRef(0);
  useEffect(
    () => () => {
      run.current++;
    },
    [],
  );
  return useCallback(() => {
    const id = ++run.current;
    return () => id === run.current;
  }, []);
}
