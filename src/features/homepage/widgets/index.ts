import type { ComponentType } from "react";
import {
  BookmarkIcon,
  CalendarIcon,
  ClockIcon,
  SunIcon,
  CodeIcon,
  GlobeIcon,
  ImageIcon,
  AppsIcon,
  LinkIcon,
  ListUnorderedIcon,
  BroadcastIcon,
  RssIcon,
  SearchIcon,
  ServerIcon,
  NoteIcon,
  StopwatchIcon,
  TypographyIcon,
  ZapIcon,
} from "@/ui/icons";
import type { FeatureIcon } from "@/core/features/types";
import {
  CustomApiWidget,
  ImageWidget,
  RssFeedWidget,
  WeatherWidget,
} from "./feeds";
import {
  BookmarkListWidget,
  LinkTreeWidget,
  SearchBarWidget,
  SearchLinksWidget,
  ServiceGridWidget,
  ServiceLinksWidget,
  ServiceLinkWidget,
} from "./links";
import type { WidgetProps } from "./shared";
import {
  HostGridWidget,
  HostStatusWidget,
  PingStatusWidget,
  QuickConnectWidget,
} from "./status";
import { NotesWidget, TextBannerWidget } from "./text";
import { CalendarWidget, ClockWidget, CountdownWidget } from "./time";
import { t } from "@/i18n";

interface WidgetType {
  label: string;
  icon: FeatureIcon;
  component?: ComponentType<WidgetProps>;
}

/** Widget types the app draws itself. The rest open in Homepage. */
export const WIDGETS: Record<string, WidgetType> = {
  service_grid: {
    label: t("homepage.widgets.services"),
    icon: AppsIcon,
    component: ServiceGridWidget,
  },
  service_link: {
    label: t("homepage.widgets.service"),
    icon: GlobeIcon,
    component: ServiceLinkWidget,
  },
  dashboard_links: {
    label: t("homepage.widgets.serviceLinks"),
    icon: LinkIcon,
    component: ServiceLinksWidget,
  },
  service_links: {
    label: t("homepage.widgets.serviceLinks"),
    icon: LinkIcon,
    component: ServiceLinksWidget,
  },
  bookmark_list: {
    label: t("homepage.widgets.bookmarks"),
    icon: BookmarkIcon,
    component: BookmarkListWidget,
  },
  link_tree: {
    label: t("homepage.widgets.links2"),
    icon: ListUnorderedIcon,
    component: LinkTreeWidget,
  },
  search_links: {
    label: t("homepage.widgets.search"),
    icon: SearchIcon,
    component: SearchLinksWidget,
  },
  search_bar: {
    label: t("homepage.widgets.search"),
    icon: SearchIcon,
    component: SearchBarWidget,
  },
  clock: {
    label: t("homepage.widgets.clock"),
    icon: ClockIcon,
    component: ClockWidget,
  },
  countdown: {
    label: t("homepage.widgets.countdown"),
    icon: StopwatchIcon,
    component: CountdownWidget,
  },
  calendar: {
    label: t("homepage.widgets.calendar"),
    icon: CalendarIcon,
    component: CalendarWidget,
  },
  notes: {
    label: t("homepage.widgets.notes"),
    icon: NoteIcon,
    component: NotesWidget,
  },
  markdown_notes: {
    label: t("homepage.widgets.notes"),
    icon: NoteIcon,
    component: NotesWidget,
  },
  text_banner: {
    label: t("homepage.widgets.banner"),
    icon: TypographyIcon,
    component: TextBannerWidget,
  },
  ping_status: {
    label: t("homepage.widgets.ping"),
    icon: BroadcastIcon,
    component: PingStatusWidget,
  },
  host_status: {
    label: t("homepage.widgets.host"),
    icon: ServerIcon,
    component: HostStatusWidget,
  },
  host_grid: {
    label: t("homepage.widgets.hosts"),
    icon: ServerIcon,
    component: HostGridWidget,
  },
  quick_connect: {
    label: t("homepage.widgets.quickConnect"),
    icon: ZapIcon,
    component: QuickConnectWidget,
  },
  ssh_quick_connect: {
    label: t("homepage.widgets.quickConnect"),
    icon: ZapIcon,
    component: QuickConnectWidget,
  },
  rss_feed: {
    label: t("homepage.widgets.feed"),
    icon: RssIcon,
    component: RssFeedWidget,
  },
  weather: {
    label: t("homepage.widgets.weather"),
    icon: SunIcon,
    component: WeatherWidget,
  },
  custom_api: {
    label: t("homepage.widgets.customApi"),
    icon: CodeIcon,
    component: CustomApiWidget,
  },
  image_widget: {
    label: t("homepage.widgets.picture"),
    icon: ImageIcon,
    component: ImageWidget,
  },
};

/** Grid headings only; the phone lists cards without them. */
export const SKIPPED_TYPES = new Set(["folder"]);

export function widgetType(typeId: string): WidgetType {
  return (
    WIDGETS[typeId] ?? { label: t("homepage.widgets.widget"), icon: AppsIcon }
  );
}
