import { View } from "react-native";
import { type IconComponent } from "@/ui/icons";
import { useThemeColor } from "@/contexts/ThemeContext";
import { t } from "@/i18n";
import { Spinner, useDelayedBusy } from "./Spinner";
import { Text } from "./Text";

/** Nothing to show yet: one line saying so and the action that fills it. */
export function EmptyState({
  icon: Icon,
  title,
  hint,
  action,
  className,
}: {
  icon?: IconComponent;
  title: string;
  hint?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  const color = useThemeColor();
  return (
    <View
      className={`items-center justify-center gap-2 p-6 ${className ?? ""}`}
    >
      {Icon ? (
        <View accessibilityElementsHidden importantForAccessibility="no">
          <Icon color={color("fg-dim")} />
        </View>
      ) : null}
      <Text accessibilityRole="header" className="text-center text-normal">
        {title}
      </Text>
      {hint ? (
        <Text className="max-w-form-width text-center text-normal text-fg-dim">
          {hint}
        </Text>
      ) : null}
      {action ? <View className="mt-1">{action}</View> : null}
    </View>
  );
}

/** A view waiting on its first load. The words come at once, the spinner late. */
export function LoadingState({
  label,
  compact,
  className,
}: {
  label?: string;
  /** One line in place of the centered block. */
  compact?: boolean;
  className?: string;
}) {
  const spins = useDelayedBusy(true);
  return (
    <View
      accessibilityLiveRegion="polite"
      className={`items-center gap-2 ${compact ? "flex-row px-3 py-2" : "justify-center p-6"} ${className ?? ""}`}
    >
      {spins ? <Spinner captioned /> : null}
      <Text className="text-normal text-fg-dim">
        {label ?? t("ui.spinner.loading")}
      </Text>
    </View>
  );
}
