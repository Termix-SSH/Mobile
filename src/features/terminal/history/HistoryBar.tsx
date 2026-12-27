import { useMemo, useState } from "react";
import { FlatList } from "react-native";
import * as Clipboard from "expo-clipboard";
import { CopyIcon, PasteIcon, PlayIcon, TrashIcon } from "@/ui/icons";
import {
  ActionRow,
  Button,
  EmptyState,
  ListRow,
  LoadingState,
  SearchBox,
  Text,
  useConfirm,
  type MenuItem,
} from "@/ui";
import { useLiveList, useSessionRepositories } from "@/core/data/hooks";
import type { SideListProps } from "@/core/features/types";
import { toUserMessage } from "@/core/errors";
import { toast } from "@/utils/toast";
import { filterHistory } from "./filter";
import { t } from "@/i18n";

/**
 * The active host's past commands. Tap types one in without running it, so it
 * can be edited first. Its menu runs, copies or deletes it.
 */
export default function HistoryBar({
  terminalRef,
  host,
  onDone,
}: SideListProps) {
  const history = useSessionRepositories().commandHistory;
  const confirm = useConfirm();
  const [query, setQuery] = useState("");
  const list = useLiveList(
    history,
    async () => (host && host.id > 0 ? history.list(host) : []),
    [history, host],
  );
  const shown = useMemo(
    () => filterHistory(list.data, query),
    [list.data, query],
  );

  const type = (command: string, run: boolean) => {
    onDone();
    terminalRef.current?.sendInput(run ? `${command}\r` : command);
  };

  const clearAll = async () => {
    if (!host) return;
    // The question comes up over the terminal, not over this list.
    onDone();
    const ok = await confirm({
      title: t("terminal.history.historyBar.clearHistoryForThisHost"),
      confirmLabel: t("terminal.history.historyBar.clear"),
    });
    if (!ok) return;
    try {
      await history.clear(host);
      toast.success(t("terminal.history.historyBar.historyCleared"));
    } catch (e) {
      toast.error(
        toUserMessage(e, t("terminal.history.historyBar.couldNotClear")),
      );
    }
  };

  const menuFor = (command: string): MenuItem[] => [
    {
      id: "run",
      label: t("terminal.history.historyBar.run"),
      icon: PlayIcon,
      onPress: () => type(command, true),
    },
    {
      id: "type",
      label: t("terminal.history.historyBar.typeWithoutRunning"),
      icon: PasteIcon,
      onPress: () => type(command, false),
    },
    {
      id: "copy",
      label: t("terminal.history.historyBar.copy"),
      icon: CopyIcon,
      onPress: () => {
        onDone();
        void Clipboard.setStringAsync(command).then(() =>
          toast.success(t("terminal.history.historyBar.copied")),
        );
      },
    },
    {
      id: "delete",
      label: t("terminal.history.historyBar.delete"),
      icon: TrashIcon,
      destructive: true,
      separated: true,
      onPress: () => {
        if (!host) return;
        history
          .remove(host, command)
          .catch((e) =>
            toast.error(
              toUserMessage(e, t("terminal.history.historyBar.couldNotDelete")),
            ),
          );
      },
    },
  ];

  return (
    <>
      <ActionRow
        fit
        tone="frame"
        end={
          list.data.length > 0 ? (
            <Button variant="normal" onPress={clearAll}>
              {t("terminal.history.historyBar.clear")}
            </Button>
          ) : null
        }
      >
        <SearchBox
          containerClassName="flex-1"
          value={query}
          onChangeText={setQuery}
          placeholder={t("terminal.history.historyBar.searchHistory")}
        />
      </ActionRow>
      {list.loading ? (
        <LoadingState className="flex-1" />
      ) : (
        <FlatList
          className="flex-1"
          keyboardShouldPersistTaps="handled"
          data={shown}
          keyExtractor={(command) => command}
          renderItem={({ item: command }) => (
            <ListRow
              title={
                <Text
                  className="shrink font-mono text-normal"
                  numberOfLines={2}
                >
                  {command}
                </Text>
              }
              onPress={() => type(command, false)}
              accessibilityHint={t(
                "terminal.history.historyBar.typesTheCommandWithoutRunning",
              )}
              menu={menuFor(command)}
            />
          )}
          ListEmptyComponent={
            <EmptyState
              title={
                query
                  ? t("terminal.history.historyBar.noCommandsMatch")
                  : t("terminal.history.historyBar.noHistoryYet")
              }
              hint={
                query
                  ? undefined
                  : t("terminal.history.historyBar.commandsYouRunOnThis")
              }
            />
          }
        />
      )}
    </>
  );
}
