import { Fragment, useMemo, useSyncExternalStore } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { HistoryIcon } from "@/ui/icons";
import { Pane, Text, ToolDivider } from "@/ui";
import { useThemeColor } from "@/contexts/ThemeContext";
import { suggestCommands, type CommandLineTracker } from "./capture";
import { t } from "@/i18n";

/** Past commands that start with what is typed. Tapping one types the rest. */
export function SuggestionStrip({
  tracker,
  history,
  onPick,
}: {
  tracker: CommandLineTracker;
  history: string[];
  onPick: (rest: string) => void;
}) {
  const color = useThemeColor();
  const line = useSyncExternalStore(
    (l) => tracker.subscribe(l),
    () => tracker.current(),
  );
  const items = useMemo(() => suggestCommands(history, line), [history, line]);
  if (items.length === 0) return null;
  const typed = line.trimStart();
  return (
    <Pane
      edge="top"
      tone="frame"
      className="absolute inset-x-0 bottom-0"
      style={{ zIndex: 20 }}
    >
      <ScrollView
        horizontal
        keyboardShouldPersistTaps="always"
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ alignItems: "center" }}
      >
        <View className="pl-3 pr-1">
          <HistoryIcon size={14} color={color("fg-dim")} />
        </View>
        {items.map((command, i) => (
          <Fragment key={command}>
            {i > 0 ? <ToolDivider /> : null}
            <Pressable
              onPress={() => onPick(command.slice(typed.length))}
              accessibilityRole="button"
              accessibilityLabel={t("terminal.history.suggestionStrip.use", {
                command,
              })}
              className="min-h-tool-row justify-center px-2"
            >
              <Text className="font-mono text-small text-fg" numberOfLines={1}>
                <Text className="font-mono text-small text-fg-dim">
                  {typed}
                </Text>
                {command.slice(typed.length)}
              </Text>
            </Pressable>
          </Fragment>
        ))}
      </ScrollView>
    </Pane>
  );
}
