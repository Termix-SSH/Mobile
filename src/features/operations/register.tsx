import { router } from "expo-router";
import { HistoryIcon, ShieldCheckIcon, ZapIcon } from "@/ui/icons";
import type { FeatureDef } from "@/core/features/types";
import { ApprovalsCard } from "./ApprovalsCard";
import { t } from "@/i18n";

/**
 * Actions plugins declare on the server: one list per host, plus approvals
 * and run history. The list comes from the server's catalog, so a new plugin's
 * actions show up here with no app update.
 */
export const operationsFeature: FeatureDef = {
  id: "operations",
  plugins: ["operations-center"],
  // The plugin's other pages open from the server.
  replacesViews: ["host"],
  title: t("operations.register.actions"),
  source: "native",
  // Core has these routes since 27.1. Before that the plugin brings them.
  requires: {
    plugin: "operations-center",
    pluginApiOnly: true,
    inCore: true,
  },
  availableOn: ["server"],
  hostActions: [
    {
      id: "operations.host-actions",
      label: t("operations.register.actions"),
      icon: ZapIcon,
      group: "manage",
      order: 5,
      isAvailable: () => true,
      run: (host, ctx) => {
        ctx.close();
        router.push({
          pathname: "/tabs/settings/HostActions" as never,
          params: { id: String(host.id) },
        });
      },
    },
  ],
  homeCards: [
    {
      id: "operations.approvals",
      title: t("operations.register.waitingForApproval"),
      icon: ShieldCheckIcon,
      order: 35,
      component: ApprovalsCard,
    },
  ],
  tools: [
    {
      id: "operations.approvals",
      label: t("operations.register.approvals"),
      description: t("operations.register.actionsWaitingForAPerson"),
      icon: ShieldCheckIcon,
      order: 70,
      href: "/tabs/settings/Approvals",
    },
    {
      id: "operations.history",
      label: t("operations.register.runHistory"),
      description: t("operations.register.everyActionAnyoneRanFrom"),
      icon: HistoryIcon,
      order: 71,
      href: "/tabs/settings/RunHistory",
    },
  ],
};
