import { useMemo } from "react";
import { usePathname } from "expo-router";
import { useTerminalSessions } from "@/contexts/TerminalSessionsContext";
import { useThemeColor } from "@/contexts/ThemeContext";
import { useSessionStatuses, type SessionState } from "@/core/sessions/status";
import { TabButton, type CountTone } from "@/ui";
import {
  GearIcon,
  HomeIcon,
  ServerIcon,
  TerminalIcon,
  ToolsIcon,
  type IconComponent,
} from "@/ui/icons";
import { SPACE } from "@/constants/tokens";
import { t } from "@/i18n";
import { openTab } from "./navigate";

export type TabName = "home" | "hosts" | "sessions" | "tools" | "settings";

export const TABS: { name: TabName; label: string; icon: IconComponent }[] = [
  { name: "home", label: t("shell.bottomBar.home"), icon: HomeIcon },
  { name: "hosts", label: t("shell.bottomBar.hosts"), icon: ServerIcon },
  {
    name: "sessions",
    label: t("shell.bottomBar.sessions"),
    icon: TerminalIcon,
  },
  { name: "tools", label: t("shell.bottomBar.tools"), icon: ToolsIcon },
  { name: "settings", label: t("shell.bottomBar.settings"), icon: GearIcon },
];

export const tabHref = (name: TabName) => `/(tabs)/${name}`;

/** The main tab a path shows, or null on a page stacked over them. */
export function tabAt(pathname: string): TabName | null {
  return TABS.find((tab) => pathname === `/${tab.name}`)?.name ?? null;
}

const TROUBLE: SessionState[] = ["reconnecting", "offline", "failed"];

/** The worst state among open tabs, for the mark on the Sessions tab. */
export function sessionsMark(
  ids: string[],
  statuses: Readonly<Record<string, { state: SessionState }>>,
): "failed" | "trouble" | null {
  let mark: "failed" | "trouble" | null = null;
  for (const id of ids) {
    const state = statuses[id]?.state;
    if (state === "failed") return "failed";
    if (state && TROUBLE.includes(state)) mark = "trouble";
  }
  return mark;
}

/** The five main tabs as buttons, for the bottom bar and the rail. */
export function TabButtons({
  edge,
  minHeight,
  grow,
}: {
  edge: "top" | "left" | "right";
  minHeight: number;
  grow?: boolean;
}) {
  const color = useThemeColor();
  const current = tabAt(usePathname());
  const { sessions } = useTerminalSessions();
  const statuses = useSessionStatuses();
  const tone = useMemo((): CountTone => {
    const mark = sessionsMark(
      sessions.map((s) => s.id),
      statuses,
    );
    return mark === "failed" ? "error" : mark ? "warn" : "accent";
  }, [sessions, statuses]);

  return TABS.map(({ name, label, icon: Icon }) => {
    const selected = current === name;
    const count = name === "sessions" ? sessions.length : 0;
    return (
      <TabButton
        key={name}
        testID={`tab-${name}`}
        label={label}
        spoken={count ? t("shell.bottomBar.open", { label, count }) : undefined}
        icon={
          <Icon
            size={SPACE[4] + SPACE[1]}
            color={color(selected ? "link" : "fg-dim")}
          />
        }
        selected={selected}
        count={count}
        tone={tone}
        edge={edge}
        minHeight={minHeight}
        grow={grow}
        onPress={() => {
          if (!selected) openTab(tabHref(name));
        }}
      />
    );
  });
}
