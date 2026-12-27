import { useEffect, useRef, useState } from "react";
import { Platform, View } from "react-native";
import { ChevronDownIcon, ChevronUpIcon, SearchIcon, XIcon } from "@/ui/icons";
import { Button, IconButton, Input, Pane, Text } from "@/ui";
import { useThemeColor } from "@/contexts/ThemeContext";
import type {
  TerminalSearchOptions,
  TerminalSearchResult,
} from "@/modules/termix-terminal";
import { t } from "@/i18n";

// Only Android's search knows these; iOS uses ghostty's plain text search.
const HAS_OPTIONS = Platform.OS === "android";

export function searchLabel(result: TerminalSearchResult, query: string) {
  if (!query) return "";
  if (result.total === 0) return t("terminal.searchBar.noResults");
  return result.index >= 0
    ? t("terminal.searchBar.hit", {
        index: result.index + 1,
        total: result.total,
      })
    : `${result.total}`;
}

/** Find in the terminal: text, hit count, next and previous. */
export function SearchBar({
  result,
  onSearch,
  onStep,
  onClose,
}: {
  result: TerminalSearchResult;
  onSearch: (query: string, options: TerminalSearchOptions) => void;
  onStep: (forward: boolean) => void;
  onClose: () => void;
}) {
  const color = useThemeColor();
  const [query, setQuery] = useState("");
  const [options, setOptions] = useState<TerminalSearchOptions>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchRef = useRef(onSearch);
  searchRef.current = onSearch;

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => searchRef.current(query, options), 250);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [query, options]);

  const toggle = (
    key: keyof TerminalSearchOptions,
    text: string,
    label: string,
  ) => (
    <Button
      size="sm"
      variant="ghost"
      active={!!options[key]}
      onPress={() => setOptions((o) => ({ ...o, [key]: !o[key] }))}
      accessibilityRole="switch"
      accessibilityState={{ checked: !!options[key] }}
      accessibilityLabel={label}
    >
      {text}
    </Button>
  );

  return (
    <Pane
      edge="bottom"
      tone="frame"
      className="absolute inset-x-0 top-0 px-2"
      style={{ zIndex: 30 }}
    >
      <View className="min-h-touch flex-row items-center">
        <Input
          size="sm"
          containerClassName="mr-1 flex-1"
          autoFocus
          value={query}
          onChangeText={setQuery}
          placeholder={t("terminal.searchBar.find")}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          onSubmitEditing={() => onStep(true)}
          leading={<SearchIcon color={color("fg-dim")} />}
          trailing={
            <Text className="text-small text-fg-dim">
              {searchLabel(result, query)}
            </Text>
          }
        />
        <IconButton
          icon={ChevronUpIcon}
          label={t("terminal.searchBar.previous")}
          onPress={() => onStep(false)}
        />
        <IconButton
          icon={ChevronDownIcon}
          label={t("terminal.searchBar.next")}
          onPress={() => onStep(true)}
        />
        <IconButton
          icon={XIcon}
          label={t("terminal.searchBar.closeFind")}
          onPress={onClose}
        />
      </View>
      {HAS_OPTIONS ? (
        <View className="flex-row gap-1 pb-2">
          {toggle("caseSensitive", "Aa", t("terminal.searchBar.matchCase"))}
          {toggle("wholeWord", "W", t("terminal.searchBar.wholeWord"))}
          {toggle("regex", ".*", t("terminal.searchBar.regularExpression"))}
        </View>
      ) : null}
    </Pane>
  );
}
