import { useEffect, useSyncExternalStore } from "react";

let floor = 0;
const listeners = new Set<() => void>();

function set(next: number) {
  if (next === floor) return;
  floor = next;
  listeners.forEach((l) => l());
}

/** Keeps messages above bars this high, from the bottom of the window. */
export function useRaiseToasts(height: number) {
  useEffect(() => {
    set(height);
    return () => set(0);
  }, [height]);
}

export function useToastFloor(): number {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    () => floor,
    () => floor,
  );
}
