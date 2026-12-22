import { useState } from "react";
import { router } from "expo-router";
import { CodeSquareIcon, PlayIcon } from "@/ui/icons";
import { useThemeColor } from "@/contexts/ThemeContext";
import { useLiveList, useRepositories } from "@/core/data/hooks";
import { HomeCard } from "@/screens/home/HomeCard";
import type { Snippet } from "@/types";
import { ListRow, Text } from "@/ui";
import { RunOnHostsSheet } from "./RunOnHostsSheet";
import { t } from "@/i18n";

const SHOWN = 6;

/** Snippets that run as-is, first in the user's order. */
export function homeSnippets(list: Snippet[]): Snippet[] {
  return list
    .filter((s) => !s.isNote)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .slice(0, SHOWN);
}

/** The first snippets, each run on hosts picked in a sheet. */
export function SnippetsCard() {
  const repos = useRepositories();
  const color = useThemeColor();
  const list = useLiveList(repos.snippets, () => repos.snippets.list(), [
    repos,
  ]);
  const [running, setRunning] = useState<Snippet | null>(null);
  const shown = homeSnippets(list.data);
  if (shown.length === 0) return null;

  return (
    <HomeCard
      title={t("snippets.snippetsCard.snippets")}
      icon={CodeSquareIcon}
      action={t("snippets.snippetsCard.all")}
      onAction={() => router.push("/tabs/settings/Snippets" as never)}
    >
      {shown.map((snippet) => (
        <ListRow
          key={snippet.id}
          title={snippet.name}
          icon={<PlayIcon size={16} color={color("accent")} />}
          meta={
            <Text
              className="font-mono text-small text-fg-dim"
              numberOfLines={1}
            >
              {snippet.content.split("\n")[0]}
            </Text>
          }
          onPress={() => setRunning(snippet)}
          accessibilityLabel={t("snippets.snippetsCard.run", {
            name: snippet.name,
          })}
        />
      ))}
      <RunOnHostsSheet snippet={running} onClose={() => setRunning(null)} />
    </HomeCard>
  );
}
