import { GearIcon, ServerIcon } from "@/ui/icons";
import type { FeatureDef, SessionTabProps } from "@/core/features/types";
import { isSshHost } from "@/utils/hosts";
import { Services } from "./Services";
import { ServicesCard } from "./ServicesCard";
import { t } from "@/i18n";

const servicesOn = (host: Parameters<typeof isSshHost>[0]) =>
  isSshHost(host) && !!host.enableServices;

function ServicesTab({ session, isVisible }: SessionTabProps) {
  return <Services host={session.host} isVisible={isVisible} />;
}

export const servicesFeature: FeatureDef = {
  id: "service-manager",
  title: t("services.register.services"),
  source: "native",
  // Only over the phone's own SSH.
  availableOn: ["local", "server"],
  sessionTabs: [
    {
      type: "services",
      icon: ServerIcon,
      titleSuffix: () => "Services",
      shortLabel: () => "Services",
      needs: ["exec"],
      serverTabTypes: [],
      toServerTabType: () => "services",
      component: ServicesTab,
    },
  ],
  hostActions: [
    {
      id: "services.open",
      label: t("services.register.services"),
      icon: GearIcon,
      group: "connect",
      order: 35,
      isAvailable: servicesOn,
      run: (_host, ctx) => ctx.openSession("services"),
    },
  ],
  tools: [
    {
      id: "services",
      label: t("services.register.services"),
      description: t("services.register.startStopAndReadLogs"),
      icon: GearIcon,
      order: 40,
      tabType: "services",
      isAvailable: servicesOn,
    },
  ],
  dashboardCards: [
    {
      id: "service-manager",
      title: t("services.register.services"),
      order: 30,
      tabType: "services",
      isAvailable: (host) => isSshHost(host) && !!host.enableServices,
      component: ServicesCard,
    },
  ],
  hostToggles: [
    {
      key: "enableServices",
      label: t("services.register.services"),
      group: "feature",
      order: 45,
    },
  ],
  hostBadges: [
    {
      label: "SVC",
      order: 55,
      show: (host) => !!host.enableServices,
    },
  ],
  hostFilters: [
    {
      group: "features",
      value: "services",
      label: t("services.register.services"),
      order: 45,
      matches: (host) => !!host.enableServices,
    },
  ],
};
