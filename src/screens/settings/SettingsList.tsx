import { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import Constants from "expo-constants";
import { ChevronRightIcon, SearchIcon } from "@/ui/icons";
import { useThemeColor } from "@/contexts/ThemeContext";
import { EmptyState, Input, List, ListRow, Text } from "@/ui";
import { useBottomInset } from "@/ui/bottom-inset";
import {
  searchSettings,
  type SettingsGroup,
  type SettingsItemDef,
} from "./schema";
import { t } from "@/i18n";

/** The pages of Settings, or what a search found. */
export function SettingsList({
  groups,
  selected,
  initialQuery = "",
  onSection,
  onItem,
}: {
  groups: SettingsGroup[];
  /** The page on show beside the list. */
  selected?: string;
  initialQuery?: string;
  onSection: (group: SettingsGroup) => void;
  /** A search result: a link, or a control on a section's page. */
  onItem: (item: SettingsItemDef) => void;
}) {
  const color = useThemeColor();
  const bottom = useBottomInset();
  const [query, setQuery] = useState(initialQuery);
  const version = Constants.expoConfig?.version ?? "";
  const hits = useMemo(() => searchSettings(groups, query), [groups, query]);
  const searching = query.trim().length > 0;
  const chevron = <ChevronRightIcon color={color("fg-dim")} />;

  return (
    <ScrollView
      className="flex-1"
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingBottom: bottom }}
    >
      <View className="p-3">
        <Input
          value={query}
          onChangeText={setQuery}
          placeholder={t("settings.searchSettings")}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          leading={<SearchIcon color={color("fg-dim")} />}
          accessibilityLabel={t("settings.searchSettings")}
        />
      </View>

      <List className="mx-3">
        {searching
          ? hits.map(({ item, sectionTitle }) => (
              <ListRow
                key={item.id}
                title={item.label}
                accessibilityLabel={item.label}
                meta={sectionTitle}
                icon={<item.icon color={color("fg-dim")} />}
                trailing={chevron}
                onPress={() => onItem(item)}
              />
            ))
          : groups.map((group) => {
              const { section } = group;
              const picked = selected === section.id;
              return (
                <ListRow
                  key={section.id}
                  title={section.title}
                  meta={section.description}
                  selected={picked}
                  icon={
                    <section.icon
                      color={color(picked ? "selected-fg" : "fg-dim")}
                    />
                  }
                  trailing={selected === undefined ? chevron : null}
                  onPress={() => onSection(group)}
                />
              );
            })}
      </List>

      {searching && !hits.length ? (
        <EmptyState title={t("settings.noSettingsMatch")} />
      ) : null}

      <Text className="p-3 text-center text-small text-fg-dim">
        {version
          ? t("settings.termixMobileV", { appVersion: version })
          : t("settings.termixMobile")}
      </Text>
    </ScrollView>
  );
}
