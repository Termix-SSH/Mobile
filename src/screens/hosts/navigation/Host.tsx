import { memo } from "react";
import { Pressable, View } from "react-native";
import {
  ChevronDownIcon,
  ChevronRightIcon,
  ChevronUpIcon,
  GrabberIcon,
  KebabHorizontalIcon,
  PinFillIcon,
} from "@/ui/icons";
import { SSHHost } from "@/types";
import {
  Badge,
  Button,
  Checkbox,
  IconButton,
  ListRow,
  LookIcon,
  OsLogo,
  Text,
  isLookColor,
  isSecondaryClick,
  lookIcon,
} from "@/ui";
import { useThemeColor } from "@/contexts/ThemeContext";
import { SIZES, SPACE } from "@/constants/tokens";
import type { HostBadgeDef, HostRowDataDef } from "@/core/features";
import { parseDataValue } from "@/core/data-values/data-value";
import { useActiveAccount } from "@/core/accounts";
import { useWindowInfo } from "@/utils/window-class";
import { osLogoId, useHostOs } from "@/core/hosts/host-os";
import { DataValues } from "@/ui/DataValues";
import { hostTone, type HostListPrefs } from "@/core/host-list-prefs";
import { isSshActive } from "@/utils/hosts";
import type { HostStatus } from "@/screens/hosts/navigation/hostTree";
import { t } from "@/i18n";

export interface HostMetrics {
  cpu: number | null;
  ram: number | null;
}

interface HostProps {
  host: SSHHost;
  status: HostStatus;
  metrics?: HostMetrics;
  /** What the row shows, from the host list preferences. */
  prefs: HostListPrefs;
  compact?: boolean;
  /** Folder depth, for the indent. */
  depth?: number;
  onPress: (host: SSHHost) => void;
  /** Opens the host's menu: the row button, a long press or a right click. */
  onMenu?: (host: SSHHost) => void;
  /** Multi select is on: rows show a checkbox. */
  selecting?: boolean;
  selected?: boolean;
  /** Reorder is on: the grip starts a drag. */
  onDrag?: () => void;
  /** Reorder without a drag: one place up or down. */
  onStep?: (by: 1 | -1) => void;
  dragging?: boolean;
  /** Feature badges, read once by the list. */
  badges: HostBadgeDef[];
  /** Live numbers from features (host metrics), read once by the list. */
  rowData?: HostRowDataDef[];
  /** How many sub-hosts sit right under it. */
  subHosts?: number;
  /** Its sub-hosts show. */
  open?: boolean;
  onToggleSubHosts?: (hostId: number) => void;
}

/**
 * The icon the user picked, else the logo of the OS the host last reported.
 * Null when there is neither, so the name takes its place.
 */
function useHostIcon(host: SSHHost, accountId: string): React.ReactNode {
  const color = useThemeColor();
  const os = useHostOs(accountId, host.id);
  const tint = isLookColor(host.color) ? host.color : color("fg-dim");
  const logo = lookIcon(host.icon) ? null : osLogoId(os);
  if (logo) return <OsLogo id={logo} color={tint} label={os ?? undefined} />;
  if (!lookIcon(host.icon) && !isLookColor(host.color)) return null;
  return <LookIcon name={host.icon} size={SIZES.icon} color={tint} />;
}

function Host({
  host,
  status,
  metrics,
  rowData = [],
  prefs,
  compact = false,
  depth = 0,
  onPress,
  onMenu,
  selecting = false,
  selected = false,
  onDrag,
  onStep,
  dragging = false,
  badges,
  subHosts = 0,
  open = false,
  onToggleSubHosts,
}: HostProps) {
  const color = useThemeColor();
  const icon = useHostIcon(host, useActiveAccount().id);
  // On a phone the badges would cut the name short, so they sit under it.
  const wide = useWindowInfo().isWide;
  const online = status === "online";
  const tone = hostTone(status, prefs.statusColors);

  const sshActive = isSshActive(host);
  const protocols: string[] = [];
  if (prefs.showBadges) {
    if (sshActive) protocols.push("SSH");
    for (const badge of badges) {
      if (badge.show(host, sshActive)) protocols.push(badge.label);
    }
  }

  // The same plain values the web's dashboard rows draw.
  const live =
    prefs.showMetrics && online
      ? rowData.flatMap((def) => parseDataValue(def.value(host, metrics)) ?? [])
      : [];
  const address = `${prefs.showUsername && host.username ? `${host.username}@` : ""}${host.ip}${prefs.showPort && host.port ? `:${host.port}` : ""}`;
  const menu = onMenu ? () => onMenu(host) : undefined;
  const tags = prefs.showTags ? (host.tags ?? []) : [];
  const protocolBadges = protocols.map((p) => <Badge key={p}>{p}</Badge>);
  const under = !wide && protocols.length > 0;

  return (
    <ListRow
      onPointerDown={(e) => {
        if (isSecondaryClick(e.nativeEvent)) menu?.();
      }}
      onPress={() => onPress(host)}
      onLongPress={menu}
      accessibilityLabel={`${host.name}, ${t(`shell.sidebar.${status}`)}`}
      accessibilityHint={
        selecting
          ? undefined
          : t("hosts.navigation.host.opensTheTerminalHoldFor")
      }
      selected={dragging || selected}
      style={{ paddingLeft: SPACE[3] + depth * SPACE[4] }}
      leading={
        selecting ? (
          <Checkbox checked={selected} onChange={() => onPress(host)} />
        ) : null
      }
      tone={tone}
      icon={prefs.showIcon ? icon : undefined}
      title={host.name}
      badges={
        <>
          {prefs.showPinIcon && host.pin ? (
            <PinFillIcon color={color("accent")} />
          ) : null}
          {prefs.showSharedBadge && host.shared ? (
            <Badge variant="accent">{t("hosts.navigation.host.shared")}</Badge>
          ) : null}
          {wide ? protocolBadges : null}
        </>
      }
      meta={prefs.showAddress ? address : undefined}
      trailing={
        <View className="flex-row items-center gap-1">
          {subHosts > 0 && onToggleSubHosts ? (
            <Button
              variant="ghost"
              icon={open ? <ChevronDownIcon /> : <ChevronRightIcon />}
              onPress={() => onToggleSubHosts(host.id)}
              accessibilityLabel={t(
                open
                  ? "hosts.navigation.host.hideSubHosts"
                  : "hosts.navigation.host.showSubHosts",
                { count: subHosts, name: host.name },
              )}
              accessibilityState={{ expanded: open }}
            >
              {String(subHosts)}
            </Button>
          ) : null}
          {onStep ? (
            <>
              <IconButton
                small
                icon={ChevronUpIcon}
                label={t("hosts.navigation.host.moveUp", { name: host.name })}
                onPress={() => onStep(-1)}
              />
              <IconButton
                small
                icon={ChevronDownIcon}
                label={t("hosts.navigation.host.moveDown", { name: host.name })}
                onPress={() => onStep(1)}
              />
            </>
          ) : null}
          {onDrag ? (
            <Pressable
              onPressIn={onDrag}
              accessibilityLabel={t("hosts.navigation.host.drag", {
                name: host.name,
              })}
              className="min-h-touch justify-center px-3"
            >
              <GrabberIcon color={color("fg-dim")} />
            </Pressable>
          ) : null}
          {menu && !selecting && !onDrag ? (
            <IconButton
              icon={KebabHorizontalIcon}
              label={t("hosts.navigation.host.menu", { name: host.name })}
              onPress={menu}
            />
          ) : null}
        </View>
      }
    >
      {live.length > 0 || tags.length > 0 || under ? (
        <View className={compact ? "gap-1" : "gap-1 pt-1"}>
          <DataValues values={live} />
          {under ? (
            <View className="flex-row flex-wrap items-center gap-1">
              {protocolBadges}
            </View>
          ) : null}
          {tags.length > 0 ? (
            <View className="flex-row flex-wrap items-center gap-1">
              {tags.slice(0, 4).map((tag, i) => (
                <Badge key={`${tag}-${i}`}>{tag}</Badge>
              ))}
              {tags.length > 4 ? (
                <Text className="text-small text-fg-dim">
                  +{tags.length - 4}
                </Text>
              ) : null}
            </View>
          ) : null}
        </View>
      ) : null}
    </ListRow>
  );
}

// Rows re-render only when their own host, status or metrics change.
export default memo(Host);
