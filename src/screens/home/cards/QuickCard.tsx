import { useState } from "react";
import { View } from "react-native";
import { ChevronRightIcon, AppsIcon, ZapIcon } from "@/ui/icons";
import { useThemeColor } from "@/contexts/ThemeContext";
import { useCapability, useQuickActions } from "@/core/features/hooks";
import { QuickConnect } from "@/screens/hosts/QuickConnect";
import { ListRow, Tile } from "@/ui";
import { HomeCard } from "../HomeCard";
import { t } from "@/i18n";

/** Quick connect, and screens from features and server plugins. */
export function QuickCard() {
  const color = useThemeColor();
  const muted = color("fg-dim");
  const canQuickConnect = useCapability("host.quickConnect");
  const { ctx, actions } = useQuickActions();
  const [quickOpen, setQuickOpen] = useState(false);
  if (!canQuickConnect && actions.length === 0) return null;

  return (
    <HomeCard title={t("home.cards.quickCard.quickAccess")} icon={AppsIcon}>
      {canQuickConnect ? (
        <ListRow
          title={t("home.cards.quickCard.quickConnect")}
          icon={<ZapIcon size={16} color={muted} />}
          meta={t("home.cards.quickCard.userHostPortWithoutSaving")}
          trailing={<ChevronRightIcon size={16} color={muted} />}
          onPress={() => setQuickOpen(true)}
        />
      ) : null}
      {actions.length > 0 ? (
        <View className="flex-row flex-wrap p-1">
          {actions.map((action) => {
            const Icon = action.icon;
            return (
              <View key={action.id} className="w-1/4">
                <Tile
                  label={action.label}
                  lines={2}
                  icon={<Icon color={color("fg")} />}
                  onPress={() => action.run(ctx)}
                />
              </View>
            );
          })}
        </View>
      ) : null}
      <QuickConnect visible={quickOpen} onClose={() => setQuickOpen(false)} />
    </HomeCard>
  );
}
