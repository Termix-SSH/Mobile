import { createElement } from "react";
import {
  BeakerIcon,
  BookmarkIcon,
  BriefcaseIcon,
  BroadcastIcon,
  BugIcon,
  CloudIcon,
  CodeIcon,
  ContainerIcon,
  CpuIcon,
  DatabaseIcon,
  DeviceDesktopIcon,
  DeviceMobileIcon,
  FileDirectoryIcon,
  FileDirectoryOpenFillIcon,
  FlagIcon,
  FlameIcon,
  GearIcon,
  GitBranchIcon,
  GlobeIcon,
  HomeIcon,
  KeyIcon,
  LockIcon,
  MailIcon,
  MeterIcon,
  OrganizationIcon,
  PackageIcon,
  PeopleIcon,
  PersonIcon,
  PulseIcon,
  RocketIcon,
  ServerIcon,
  ShieldCheckIcon,
  ShieldIcon,
  SparkleIcon,
  StackIcon,
  StarIcon,
  TagIcon,
  TerminalIcon,
  ToolsIcon,
  ZapIcon,
  type IconComponent,
} from "./icons";
import { SUGGESTED_FOLDER_COLORS } from "@/constants/picker-colors";

/** Same ids and order as core's folder and host icon picker. */
export const LOOK_ICONS: Record<string, IconComponent> = {
  folder: FileDirectoryIcon,
  "folder-open": FileDirectoryOpenFillIcon,
  "folder-git": FileDirectoryIcon,
  server: ServerIcon,
  "server-cog": ServerIcon,
  cloud: CloudIcon,
  "cloud-cog": CloudIcon,
  database: DatabaseIcon,
  "hard-drive": DatabaseIcon,
  box: PackageIcon,
  boxes: StackIcon,
  container: ContainerIcon,
  network: GlobeIcon,
  router: BroadcastIcon,
  wifi: BroadcastIcon,
  globe: GlobeIcon,
  "globe-2": GlobeIcon,
  terminal: TerminalIcon,
  cpu: CpuIcon,
  memory: MeterIcon,
  shield: ShieldIcon,
  "shield-check": ShieldCheckIcon,
  lock: LockIcon,
  key: KeyIcon,
  rocket: RocketIcon,
  flask: BeakerIcon,
  wrench: ToolsIcon,
  hammer: ToolsIcon,
  gauge: MeterIcon,
  activity: PulseIcon,
  layers: StackIcon,
  building: OrganizationIcon,
  "building-2": OrganizationIcon,
  home: HomeIcon,
  briefcase: BriefcaseIcon,
  code: CodeIcon,
  "git-branch": GitBranchIcon,
  bug: BugIcon,
  settings: GearIcon,
  cog: GearIcon,
  star: StarIcon,
  flag: FlagIcon,
  bookmark: BookmarkIcon,
  tag: TagIcon,
  users: PeopleIcon,
  user: PersonIcon,
  zap: ZapIcon,
  flame: FlameIcon,
  leaf: SparkleIcon,
  mail: MailIcon,
  monitor: DeviceDesktopIcon,
  smartphone: DeviceMobileIcon,
};

export const LOOK_COLORS = SUGGESTED_FOLDER_COLORS;

const HEX = /^#[0-9a-fA-F]{6}$/;

export function isLookColor(value: unknown): value is string {
  return typeof value === "string" && HEX.test(value);
}

/** An icon by its saved name, or null when the name is unknown. */
export function lookIcon(
  name: string | null | undefined,
): IconComponent | null {
  return (name && LOOK_ICONS[name]) || null;
}

export function LookIcon({
  name,
  color,
  size = 14,
  fallback = ServerIcon,
}: {
  name?: string | null;
  color: string;
  size?: number;
  fallback?: IconComponent;
}) {
  return createElement(lookIcon(name) ?? fallback, { size, color });
}
