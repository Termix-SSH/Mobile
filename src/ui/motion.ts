import { useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";

/*
 * Nothing in the app animates (DESIGN.md, Motion). Controls, sheets' contents,
 * views, toasts, tabs, panels, pressed colors and theme changes appear and go at
 * once. Only these move:
 *
 *   Spinner (src/ui/Spinner.tsx)        shows the app is not stuck
 *   Progress bars                       how far a long job is
 *   Live data: terminal output, charts  the data itself is changing
 *   Things under the finger             draggable lists, the tab swipe edge,
 *                                       the split divider, a dragged tab
 *   Terminal cursor blink               people find the cursor by it
 *   The system's screen push and sheet  the platform's own, not ours
 *     slide
 *
 * With Reduce motion on, the spinner is plain text, the cursor stops blinking
 * and screens change without the push. Libraries animate through Reanimated,
 * which app/_layout.tsx keeps still. Add a line here before anything else moves.
 */

let reduced = false;
const listeners = new Set<(on: boolean) => void>();
let watching = false;

function watch() {
  if (watching) return;
  watching = true;
  AccessibilityInfo.isReduceMotionEnabled?.()
    .then(set)
    .catch(() => {});
  AccessibilityInfo.addEventListener?.("reduceMotionChanged", set);
}

function set(on: boolean) {
  if (on === reduced) return;
  reduced = on;
  listeners.forEach((l) => l(on));
}

/** The system Reduce motion setting, kept current. */
export function useReduceMotion(): boolean {
  const [on, setOn] = useState(reduced);
  useEffect(() => {
    watch();
    listeners.add(setOn);
    setOn(reduced);
    return () => {
      listeners.delete(setOn);
    };
  }, []);
  return on;
}

/** For code outside components, like a WebView's starting options. */
export function reduceMotionOn(): boolean {
  watch();
  return reduced;
}
