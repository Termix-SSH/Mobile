import { View } from "react-native";
import { PeopleIcon } from "@/ui/icons";
import { LoginEvent, ServerMetrics } from "@/types";
import { Text } from "@/ui";
import { MONO_FONT } from "@/constants/fonts";
import { WidgetCard, Stats } from "./WidgetCard";
import { t } from "@/i18n";

const USER_WIDTH = 80;

function LoginRows({
  title,
  rows,
  failed = false,
}: {
  title: string;
  rows: LoginEvent[];
  failed?: boolean;
}) {
  if (!rows.length) return null;
  return (
    <View className="gap-1">
      <Text className={`text-small ${failed ? "text-error" : "text-fg-dim"}`}>
        {title}
      </Text>
      {rows.map((e, i) => (
        <View key={i} className="flex-row gap-2">
          <Text
            weight="medium"
            className={`text-small ${failed ? "text-error" : "text-fg"}`}
            numberOfLines={1}
            style={{ fontFamily: MONO_FONT, width: USER_WIDTH }}
          >
            {e.user}
          </Text>
          <Text className="flex-1 text-small text-fg-dim" numberOfLines={1}>
            {[e.ip, e.time].filter(Boolean).join(" | ")}
          </Text>
        </View>
      ))}
    </View>
  );
}

export function LoginStatsWidget({ metrics }: { metrics: ServerMetrics }) {
  const login = metrics.loginStats;

  const recent = login?.recentLogins?.slice(0, 5) ?? [];
  const failed = login?.failedLogins?.slice(0, 5) ?? [];
  const total = login?.totalLogins ?? 0;
  const uniqueIPs = login?.uniqueIPs ?? 0;

  return (
    <WidgetCard
      icon={PeopleIcon}
      title={t("hostMetrics.widgets.loginStatsWidget.loginActivity")}
    >
      {recent.length === 0 && failed.length === 0 ? (
        <Text className="text-normal text-fg-dim">
          {t("hostMetrics.widgets.loginStatsWidget.noLoginActivityRecorded")}
        </Text>
      ) : (
        <View className="gap-3">
          <Stats
            items={[
              {
                label: t("hostMetrics.widgets.loginStatsWidget.logins"),
                value: String(total),
              },
              {
                label: t("hostMetrics.widgets.loginStatsWidget.uniqueIps"),
                value: String(uniqueIPs),
              },
              {
                label: t("hostMetrics.widgets.loginStatsWidget.failed"),
                value: login?.failedLogins?.length
                  ? String(login.failedLogins.length)
                  : null,
              },
            ]}
          />
          <LoginRows
            title={t("hostMetrics.widgets.loginStatsWidget.recent")}
            rows={recent}
          />
          <LoginRows
            title={t("hostMetrics.widgets.loginStatsWidget.failed")}
            rows={failed}
            failed
          />
        </View>
      )}
    </WidgetCard>
  );
}
