import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  type ActivityIndicatorProps,
  type StyleProp,
  type TextStyle,
} from "react-native";
import { useThemeColor } from "@/contexts/ThemeContext";
import { Text } from "./Text";
import { useReduceMotion } from "./motion";
import { t } from "@/i18n";

/** Work shorter than this shows no spinner, so nothing blinks. */
export const BUSY_DELAY_MS = 300;

/** True once `busy` has lasted long enough to show a spinner. */
export function useDelayedBusy(busy: boolean, delay = BUSY_DELAY_MS): boolean {
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (!busy) return;
    const timer = setTimeout(() => setLate(true), delay);
    return () => {
      clearTimeout(timer);
      setLate(false);
    };
  }, [busy, delay]);
  return busy && late;
}

/**
 * The loading spinner. With Reduce motion on it is plain text instead, or
 * nothing when the words next to it already say what is happening.
 */
export function Spinner({
  captioned,
  color,
  size = "small",
  ...props
}: ActivityIndicatorProps & {
  /** Text next to the spinner already says it. */
  captioned?: boolean;
}) {
  const still = useReduceMotion();
  const dim = useThemeColor()("fg-dim");
  if (!still)
    return <ActivityIndicator size={size} color={color ?? dim} {...props} />;
  if (captioned) return null;
  return (
    <Text
      className={`text-center text-small ${props.className ?? ""}`}
      style={[{ color: color ?? dim }, props.style as StyleProp<TextStyle>]}
    >
      {t("ui.spinner.loading")}
    </Text>
  );
}
