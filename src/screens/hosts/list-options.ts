import type { FilterState, SortKey } from "@/screens/hosts/navigation/hostTree";
import { t as tr } from "@/i18n";

export const SORT_OPTIONS: { id: SortKey; label: string }[] = [
  { id: "default", label: tr("hosts.defaultYourOrder") },
  { id: "name-asc", label: tr("hosts.nameAZ") },
  { id: "name-desc", label: tr("hosts.nameZA") },
  { id: "ip-asc", label: tr("hosts.ipAscending") },
  { id: "ip-desc", label: tr("hosts.ipDescending") },
  { id: "status-online", label: tr("hosts.onlineFirst") },
  { id: "status-offline", label: tr("hosts.offlineFirst") },
  { id: "pinned", label: tr("hosts.pinnedFirst") },
];

export interface FilterGroup {
  group: keyof FilterState;
  title: string;
  options: { value: string; label: string }[];
}

export const FILTER_GROUPS: FilterGroup[] = [
  {
    group: "status",
    title: tr("hosts.status"),
    options: [
      { value: "online", label: tr("hosts.online") },
      { value: "offline", label: tr("hosts.offline") },
      { value: "pinned", label: tr("hosts.pinned") },
    ],
  },
  {
    group: "protocol",
    title: tr("hosts.protocol"),
    options: [{ value: "ssh", label: "SSH" }],
  },
  { group: "features", title: tr("hosts.features"), options: [] },
];

/** The built in filters plus what features add to them. */
export function filterGroupsWith(
  extra: { group: string; value: string; label: string }[],
): FilterGroup[] {
  return FILTER_GROUPS.map((grp) => ({
    ...grp,
    options: [
      ...grp.options,
      ...extra
        .filter((f) => f.group === grp.group)
        .map((f) => ({ value: f.value, label: f.label })),
    ],
  }));
}

/** A saved filter of a feature that is turned off counts for nothing. */
export function knownFilters(
  state: FilterState,
  extra: { value: string }[],
): FilterState {
  const known = new Set(["ssh", ...extra.map((f) => f.value)]);
  return {
    ...state,
    protocol: state.protocol.filter((v) => known.has(v)),
    features: state.features.filter((v) => known.has(v)),
  };
}

/** What a filter is called on its chip. Tags are their own name. */
export function filterLabel(
  groups: FilterGroup[],
  group: keyof FilterState,
  value: string,
): string {
  return group === "tags"
    ? value
    : (groups
        .find((g) => g.group === group)
        ?.options.find((o) => o.value === value)?.label ?? value);
}

export function toggledFilter(
  state: FilterState,
  group: keyof FilterState,
  value: string,
): FilterState {
  const arr = state[group] as string[];
  return {
    ...state,
    [group]: arr.includes(value)
      ? arr.filter((v) => v !== value)
      : [...arr, value],
  } as FilterState;
}
