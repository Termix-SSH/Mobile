import { Fragment, useCallback, useMemo, useState } from "react";
import { ScrollView } from "react-native";
import * as Clipboard from "expo-clipboard";
import { CopyIcon, NoteIcon, PasteIcon, PlayIcon } from "@/ui/icons";
import {
  ActionRow,
  EmptyState,
  ListGroup,
  ListRow,
  LoadingState,
  SearchBox,
  type MenuItem,
} from "@/ui";
import { useThemeColor } from "@/contexts/ThemeContext";
import { useLiveList, useSessionRepositories } from "@/core/data/hooks";
import type { SideListProps } from "@/core/features/types";
import type { Snippet } from "@/types";
import { toast } from "@/utils/toast";
import { groupSnippets } from "./group";
import { snippetMode } from "./run";
import { useSnippetRunner } from "./useSnippetRunner";
import { t } from "@/i18n";

/** Snippets beside the terminal. Tap runs one, its menu has the rest. */
export default function SnippetsBar({
  terminalRef,
  host,
  onDone,
}: SideListProps) {
  const repos = useSessionRepositories();
  const color = useThemeColor();
  const [query, setQuery] = useState("");
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
  const snippets = useLiveList(repos.snippets, () => repos.snippets.list(), [
    repos,
  ]);
  const folders = useLiveList(
    repos.snippetFolders,
    () => repos.snippetFolders.list(),
    [repos],
  );
  const getTerminal = useCallback(() => terminalRef.current, [terminalRef]);
  const runner = useSnippetRunner(getTerminal, host, onDone);

  const groups = useMemo(
    () => groupSnippets(snippets.data, folders.data, query),
    [snippets.data, folders.data, query],
  );

  const toggle = (key: string) =>
    setClosed((prev) => {
      const next = new Set(prev);
      if (!next.delete(key)) next.add(key);
      return next;
    });

  const menuFor = (s: Snippet): MenuItem[] => [
    ...(snippetMode(s) === "run"
      ? [
          {
            id: "run",
            label: t("snippets.snippetsBar.run"),
            icon: PlayIcon,
            onPress: () => runner.start(s, "run"),
          },
        ]
      : []),
    {
      id: "insert",
      label: t("snippets.snippetsBar.insertWithoutRunning"),
      icon: PasteIcon,
      onPress: () => runner.start(s, "insert"),
    },
    {
      id: "copy",
      label: t("snippets.snippetsBar.copy"),
      icon: CopyIcon,
      onPress: () => {
        onDone();
        void Clipboard.setStringAsync(s.content).then(() =>
          toast.success(t("snippets.snippetsBar.copied")),
        );
      },
    },
  ];

  return (
    <>
      <ActionRow fit tone="frame">
        <SearchBox
          containerClassName="flex-1"
          value={query}
          onChangeText={setQuery}
          placeholder={t("snippets.snippetsBar.searchSnippets")}
        />
      </ActionRow>
      {snippets.loading ? (
        <LoadingState className="flex-1" />
      ) : (
        <ScrollView className="flex-1" keyboardShouldPersistTaps="handled">
          {groups.map((group) => {
            const open = !closed.has(group.key) || !!query;
            return (
              <Fragment key={group.key || "none"}>
                <ListGroup
                  count={group.items.length}
                  color={group.color}
                  open={open}
                  onToggle={() => toggle(group.key)}
                >
                  {group.label}
                </ListGroup>
                {(open ? group.items : []).map((s) => {
                  const Icon = s.isNote ? NoteIcon : PlayIcon;
                  return (
                    <ListRow
                      key={s.id}
                      icon={
                        <Icon color={color(s.isNote ? "fg-dim" : "link")} />
                      }
                      title={s.name}
                      meta={s.content}
                      onPress={() => runner.start(s)}
                      accessibilityHint={
                        s.isNote
                          ? t("snippets.snippetsBar.pastesTheNote")
                          : t("snippets.snippetsBar.runsTheSnippet")
                      }
                      menu={menuFor(s)}
                    />
                  );
                })}
              </Fragment>
            );
          })}
          {groups.length === 0 ? (
            <EmptyState
              title={
                query
                  ? t("snippets.snippetsBar.noSnippetsMatch")
                  : t("snippets.snippetsBar.noSnippetsYet")
              }
              hint={
                query
                  ? undefined
                  : t("snippets.snippetsBar.addSnippetsInSettingsSnippets")
              }
            />
          ) : null}
        </ScrollView>
      )}
      {runner.sheet}
    </>
  );
}
