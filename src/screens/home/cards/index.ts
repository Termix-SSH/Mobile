import {
  PulseIcon,
  BellIcon,
  ClockIcon,
  AppsIcon,
  PinIcon,
  ServerIcon,
  TerminalIcon,
} from "@/ui/icons";
import type { FeatureContext, HomeCardDef } from "@/core/features/types";
import { ActivityCard } from "./ActivityCard";
import { AlertsCard } from "./AlertsCard";
import { PinnedCard } from "./PinnedCard";
import { QuickCard } from "./QuickCard";
import { RecentCard } from "./RecentCard";
import { ServerCard } from "./ServerCard";
import { SessionsCard } from "./SessionsCard";
import { t } from "@/i18n";

const linked = (ctx: FeatureContext) =>
  ctx.account.kind === "server" && !!ctx.client;

/** Cards Home always knows. Features add more through `homeCards`. */
export const CORE_HOME_CARDS: HomeCardDef[] = [
  {
    id: "server",
    title: t("home.cards.server"),
    icon: ServerIcon,
    order: 10,
    isAvailable: linked,
    component: ServerCard,
  },
  {
    id: "sessions",
    title: t("home.cards.openSessions"),
    icon: TerminalIcon,
    order: 20,
    component: SessionsCard,
  },
  {
    id: "quick",
    title: t("home.cards.quickAccess"),
    icon: AppsIcon,
    order: 30,
    component: QuickCard,
  },
  {
    id: "alerts",
    title: t("home.cards.notifications"),
    icon: BellIcon,
    order: 40,
    isAvailable: linked,
    component: AlertsCard,
  },
  {
    id: "pinned",
    title: t("home.cards.pinnedHosts"),
    icon: PinIcon,
    order: 50,
    component: PinnedCard,
  },
  {
    id: "recent",
    title: t("home.cards.recentHosts"),
    icon: ClockIcon,
    order: 80,
    component: RecentCard,
  },
  {
    id: "activity",
    title: t("home.cards.recentActivity"),
    icon: PulseIcon,
    order: 90,
    isAvailable: linked,
    component: ActivityCard,
  },
];

export { pinnedHosts } from "./PinnedCard";
