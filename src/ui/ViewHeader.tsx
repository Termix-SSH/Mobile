import { View } from "react-native";
import { ArrowLeftIcon } from "@/ui/icons";
import { SIZES, SPACE } from "@/constants/tokens";
import { t } from "@/i18n";
import { IconButton } from "./Button";
import { useCornerPad } from "./corner-pad";
import { Text } from "./Text";

/** The one Back button every header uses. */
export function BackButton({
  onPress,
  label = t("ui.viewHeader.back"),
}: {
  onPress: () => void;
  label?: string;
}) {
  return (
    <IconButton
      icon={ArrowLeftIcon}
      iconSize={SPACE[4] + SPACE[1]}
      label={label}
      onPress={onPress}
    />
  );
}

/**
 * The one header of a screen or a view inside it: Back, then the title with a
 * quiet line under it, and actions at the right. One line under it all.
 */
export function ViewHeader({
  title,
  subtitle,
  onBack,
  left,
  icon,
  status,
  actions,
}: {
  title?: React.ReactNode;
  subtitle?: string;
  onBack?: () => void;
  /** Drawn where Back would be. */
  left?: React.ReactNode;
  icon?: React.ReactNode;
  /** A state badge at the right, with nothing to press. */
  status?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  const { onLayout, pad } = useCornerPad();
  const start = onBack ? <BackButton onPress={onBack} /> : left;
  return (
    <View
      onLayout={onLayout}
      style={{
        minHeight: SIZES.touch + SPACE[1],
        // Room for a rounded screen corner on top of the padding.
        paddingLeft: (start ? SPACE[1] : SPACE[3]) + pad.left,
        paddingRight: (actions ? SPACE[1] : SPACE[3]) + pad.right,
      }}
      className="flex-row items-center gap-2 border-b border-line bg-frame"
    >
      {start ? <View className="shrink-0">{start}</View> : null}
      {icon ? <View className="shrink-0">{icon}</View> : null}
      <View className="min-w-0 flex-1 py-1">
        {typeof title === "string" ? (
          <Text
            weight="strong"
            numberOfLines={1}
            accessibilityRole="header"
            className="text-large"
          >
            {title}
          </Text>
        ) : (
          title
        )}
        {subtitle ? (
          <Text numberOfLines={1} className="text-small text-fg-dim">
            {subtitle}
          </Text>
        ) : null}
      </View>
      {status ? <View className="shrink-0">{status}</View> : null}
      {actions ? (
        <View className="shrink-0 flex-row items-center gap-1">{actions}</View>
      ) : null}
    </View>
  );
}
