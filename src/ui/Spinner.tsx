import { ActivityIndicator, type ActivityIndicatorProps } from "react-native";
import { Text } from "./Text";
import { useReduceMotion } from "./motion";
import { t } from "@/i18n";

/**
 * The loading spinner. With Reduce motion on it is plain text instead, or
 * nothing when the words next to it already say what is happening.
 */
export function Spinner({
  captioned,
  ...props
}: ActivityIndicatorProps & {
  /** Text next to the spinner already says it. */
  captioned?: boolean;
}) {
  const still = useReduceMotion();
  if (!still) return <ActivityIndicator {...props} />;
  if (captioned) return null;
  return (
    <Text
      className={`text-center text-xs ${props.className ?? ""}`}
      style={[
        typeof props.color === "string" ? { color: props.color } : null,
        props.style,
      ]}
    >
      {t("ui.spinner.loading")}
    </Text>
  );
}
