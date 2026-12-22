import { Pressable, View } from "react-native";
import { ChevronRightIcon, PinIcon, PlusIcon, ServerIcon } from "@/ui/icons";
import { useAppContext } from "@/contexts/AppContext";
import { useThemeColor } from "@/contexts/ThemeContext";
import { useTerminalSessions } from "@/contexts/TerminalSessionsContext";
import { accounts } from "@/core/accounts";
import { useDashboardCards } from "@/core/features/hooks";
import type { HomeCardProps } from "@/core/features/types";
import { openTab } from "@/screens/shell/navigate";
import type { SSHHost } from "@/types";
import { Button, Card, EmptyState, ListRow, Pane, Text } from "@/ui";
import { isSshHost } from "@/utils/hosts";
import { HomeCard } from "../HomeCard";
import { useHomeData } from "../HomeData";
import { t } from "@/i18n";

/** Pinned hosts in name order, SSH first since only they have cards. */
export function pinnedHosts(hosts: SSHHost[]): SSHHost[] {
  return hosts
    .filter((h) => h.pin)
    .sort(
      (a, b) =>
        Number(isSshHost(b)) - Number(isSshHost(a)) ||
        (a.name || a.ip).localeCompare(b.name || b.ip),
    );
}

/** Pinned hosts with their live cards, or how to get some. */
export function PinnedCard({ accountId, active }: HomeCardProps) {
  const { hosts, hostsLoading, statuses, openHost, showHostMenu } =
    useHomeData();
  const { openAuthFlow } = useAppContext();
  const color = useThemeColor();
  const pinned = pinnedHosts(hosts);
  const local = accounts.find(accountId)?.kind === "local";

  if (hostsLoading) {
    return (
      <HomeCard
        title={t("home.cards.pinnedCard.pinned")}
        icon={PinIcon}
        loading
      />
    );
  }

  if (hosts.length === 0) {
    return (
      <Card>
        <EmptyState
          icon={ServerIcon}
          title={t("home.cards.pinnedCard.addYourFirstHost")}
          hint={t("home.cards.pinnedCard.hostsYouOpenShowUp")}
          action={
            <View className="items-center gap-2">
              <Button
                size="sm"
                variant="normal"
                onPress={() => openTab("/(tabs)/hosts?action=new")}
                icon={<PlusIcon />}
              >
                {t("home.cards.pinnedCard.addHost")}
              </Button>
              {local ? (
                <Button
                  size="sm"
                  variant="ghost"
                  onPress={() => openAuthFlow("server")}
                >
                  {t("home.cards.pinnedCard.linkAServer")}
                </Button>
              ) : null}
            </View>
          }
        />
      </Card>
    );
  }

  if (pinned.length === 0) {
    return (
      <Card>
        <EmptyState
          icon={PinIcon}
          title={t("home.cards.pinnedCard.pinAHostToSee")}
          hint={t("home.cards.pinnedCard.pinnedHostsShowTheirMetrics")}
          action={
            <Button
              size="sm"
              variant="normal"
              onPress={() => openTab("/(tabs)/hosts")}
            >
              {t("home.cards.pinnedCard.goToHosts")}
            </Button>
          }
        />
      </Card>
    );
  }

  return (
    <HomeCard
      title={t("home.cards.pinnedCard.pinned")}
      icon={PinIcon}
      meta={String(pinned.length)}
    >
      {pinned.map((host, index) => (
        <Pane
          key={`${accountId}:${host.id}`}
          tone="frame"
          edge={index ? "top" : undefined}
        >
          <HostSection
            host={host}
            accountId={accountId}
            active={active}
            state={statuses[host.id] ?? "unknown"}
            onOpen={() => openHost(host)}
            onMore={() => showHostMenu(host)}
            chevron={color("fg-dim")}
          />
        </Pane>
      ))}
    </HomeCard>
  );
}

const TONE = { online: "ok", offline: "error", unknown: "off" } as const;

function HostSection({
  host,
  accountId,
  active,
  state,
  onOpen,
  onMore,
  chevron,
}: {
  host: SSHHost;
  accountId: string;
  active: boolean;
  state: "online" | "offline" | "unknown";
  onOpen: () => void;
  onMore: () => void;
  chevron: string;
}) {
  const cards = useDashboardCards(host);
  const { navigateToSessions } = useTerminalSessions();
  return (
    <>
      <ListRow
        tone={TONE[state]}
        title={host.name || host.ip}
        meta={`${host.username ? `${host.username}@` : ""}${host.ip}`}
        trailing={<ChevronRightIcon color={chevron} />}
        onPress={onOpen}
        onLongPress={onMore}
        accessibilityHint={t("home.cards.pinnedCard.opensTheTerminalHoldFor")}
      />
      <View className="gap-3 p-3">
        {cards.length === 0 ? (
          <Text className="text-small text-fg-dim">
            {t("home.cards.pinnedCard.turnOnDockerOrServices")}
          </Text>
        ) : (
          cards.map((card) => {
            const Feature = card.component;
            return (
              <Pressable
                key={card.id}
                accessibilityRole="button"
                accessibilityHint={t("home.cards.pinnedCard.opens", {
                  title: card.title,
                })}
                onPress={() => void navigateToSessions(host, card.tabType)}
              >
                {/* a11y-reads-children: each card draws its own text */}
                <Feature host={host} accountId={accountId} active={active} />
              </Pressable>
            );
          })
        )}
      </View>
    </>
  );
}
