/** Keys that repeat while held, and how fast. */

import { useRef, useEffect } from "react";

/** The rest stay out, so a long press can open their other characters. */
export const REPEATING_KEY_IDS = new Set([
  "arrowUp",
  "arrowDown",
  "arrowLeft",
  "arrowRight",
  "backspace",
  "delete",
  "space",
  "pageUp",
  "pageDown",
]);

export const isRepeatingKey = (id: string): boolean =>
  REPEATING_KEY_IDS.has(id);

/** Milliseconds before a held key repeats, and between repeats. */
export const DEFAULT_KEY_REPEAT_INITIAL_DELAY = 250;

export const DEFAULT_KEY_REPEAT_INTERVAL = 100;

export const normalizeKeyRepeatInterval = (value: number): number =>
  Math.min(1000, Math.max(30, value || DEFAULT_KEY_REPEAT_INTERVAL));

export const normalizeKeyRepeatInitialDelay = (value: number): number =>
  Math.min(2000, Math.max(100, value || DEFAULT_KEY_REPEAT_INITIAL_DELAY));

const clearTimers = (
  timeoutRef: React.MutableRefObject<ReturnType<typeof setTimeout> | null>,
  intervalRef: React.MutableRefObject<ReturnType<typeof setInterval> | null>,
) => {
  if (timeoutRef.current) {
    clearTimeout(timeoutRef.current);
    timeoutRef.current = null;
  }
  if (intervalRef.current) {
    clearInterval(intervalRef.current);
    intervalRef.current = null;
  }
};

export const useKeyRepeat = (
  isPressed: boolean,
  enabled: boolean,
  onPress: () => void,
  repeatingInterval: number,
  initialDelay: number,
): void => {
  const repeatTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const repeatIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const onPressRef = useRef(onPress);

  useEffect(() => {
    onPressRef.current = onPress;
  }, [onPress]);

  useEffect(() => {
    return () => clearTimers(repeatTimeoutRef, repeatIntervalRef);
  }, []);

  useEffect(() => {
    if (isPressed && enabled) {
      repeatTimeoutRef.current = setTimeout(() => {
        repeatIntervalRef.current = setInterval(() => {
          onPressRef.current();
        }, normalizeKeyRepeatInterval(repeatingInterval));
      }, normalizeKeyRepeatInitialDelay(initialDelay));

      return () => clearTimers(repeatTimeoutRef, repeatIntervalRef);
    }

    clearTimers(repeatTimeoutRef, repeatIntervalRef);
  }, [isPressed, enabled, repeatingInterval, initialDelay]);
};
