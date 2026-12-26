import { View } from "react-native";
import { useThemeColor } from "@/contexts/ThemeContext";
import {
  HOST_LIST_FIELDS,
  setHostListPrefs,
  useHostListPrefs,
} from "@/core/host-list-prefs";
import {
  SectionLabel,
  SettingRow,
  Sheet,
  SheetBody,
  SheetRow,
  Switch,
  Text,
} from "@/ui";
import { XIcon } from "@/ui/icons";
import { t as tr } from "@/i18n";
import { SORT_OPTIONS } from "./list-options";
import type { useHostListView } from "./useHostListView";

export type HostSheet = "sort" | "filter" | "customize" | null;

/** The sort, filter and customize sheets of the host list. */
export function HostListSheets({
  sheet,
  onClose,
  view,
}: {
  sheet: HostSheet;
  onClose: () => void;
  view: ReturnType<typeof useHostListView>;
}) {
  const color = useThemeColor();
  const listPrefs = useHostListPrefs();
  return (
    <>
      <Sheet
        visible={sheet === "customize"}
        onClose={onClose}
        title={tr("hosts.customizeList")}
        description={tr("hosts.chooseWhatEachHostRow")}
        scroll
      >
        <SheetBody className="gap-0">
          {HOST_LIST_FIELDS.map((f, i) => (
            <SettingRow
              key={f.key}
              label={f.label}
              description={f.description}
              last={i === HOST_LIST_FIELDS.length - 1}
            >
              <Switch
                checked={listPrefs[f.key]}
                disabled={f.dependsOnAddress && !listPrefs.showAddress}
                accessibilityLabel={f.label}
                onChange={(v) => void setHostListPrefs({ [f.key]: v })}
              />
            </SettingRow>
          ))}
          <Text className="pt-3 text-small text-fg-dim">
            {tr("hosts.rowDensityFollowsSettingsAppearance")}
          </Text>
        </SheetBody>
      </Sheet>

      <Sheet
        visible={sheet === "sort"}
        onClose={onClose}
        title={tr("hosts.sortHosts")}
        scroll
      >
        {SORT_OPTIONS.map((opt) => (
          <SheetRow
            key={opt.id}
            label={opt.label}
            selected={view.sortKey === opt.id}
            onPress={() => {
              view.changeSort(opt.id);
              onClose();
            }}
          />
        ))}
      </Sheet>

      <Sheet
        visible={sheet === "filter"}
        onClose={onClose}
        title={tr("hosts.filters")}
        scroll
      >
        {/* Always there, so picking a filter does not push the rows down. */}
        <SheetRow
          icon={
            <XIcon color={color(view.isFilterActive ? "accent" : "fg-dim")} />
          }
          label={tr("hosts.clearAllFilters")}
          disabled={!view.isFilterActive}
          onPress={view.clearFilters}
        />
        {[
          ...view.filterGroups,
          ...(view.allTags.length
            ? [
                {
                  group: "tags" as const,
                  title: tr("hosts.tags"),
                  options: view.allTags.map((t) => ({ value: t, label: t })),
                },
              ]
            : []),
        ].map((grp) => (
          <View key={grp.group}>
            <View className="px-3 pt-3">
              <SectionLabel>{grp.title}</SectionLabel>
            </View>
            {grp.options.map((opt) => (
              <SheetRow
                key={opt.value}
                label={opt.label}
                selected={(view.filterState[grp.group] as string[]).includes(
                  opt.value,
                )}
                onPress={() => view.toggleFilter(grp.group, opt.value)}
              />
            ))}
          </View>
        ))}
      </Sheet>
    </>
  );
}
