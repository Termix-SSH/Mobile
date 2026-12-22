import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { useThemeColor } from "@/contexts/ThemeContext";
import type { ExecTarget } from "@/core/exec";
import type { FeatureIcon } from "@/core/features/types";
import { Text } from "@/ui";
import { Spinner } from "@/ui/Spinner";
import { deviceWord } from "@/utils/device-word";
import { t } from "@/i18n";

/**
 * One feature of a pinned host: its title, then its body or why it can't. It
 * sits inside the Pinned card, so it has no box of its own.
 */
export function CardFrame({
  title,
  icon: Icon,
  target,
  error,
  loading,
  onPress,
  children,
}: {
  title: string;
  icon: FeatureIcon;
  target: ExecTarget;
  error?: string;
  loading?: boolean;
  onPress?: () => void;
  children?: ReactNode;
}) {
  const color = useThemeColor();
  const reason =
    target.phase === "failed" ? target.failure.message : error || null;
  // A plain View when there is nothing to press, so a parent can take the tap.
  const Box = onPress ? Pressable : View;
  return (
    <Box onPress={onPress} className="gap-2">
      <View className="flex-row items-center gap-2">
        <Icon color={color("fg-dim")} />
        <Text className="min-w-0 flex-1 text-small text-fg-dim">{title}</Text>
        {target.phase === "local" ? (
          <Text className="text-small text-fg-dim">
            {t("home.cardFrame.this", { deviceWord })}
          </Text>
        ) : null}
      </View>
      {reason ? (
        <Text className="text-small text-fg-dim" numberOfLines={2}>
          {reason}
        </Text>
      ) : target.phase === "connecting" || loading ? (
        <View className="items-start">
          <Spinner />
        </View>
      ) : (
        children
      )}
    </Box>
  );
}
