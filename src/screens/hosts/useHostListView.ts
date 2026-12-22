import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useHostFilters } from "@/core/features";
import {
  DEFAULT_FILTERS,
  applyFilters,
  buildHostTree,
  collectAllTags,
  collectFolderPaths,
  collectMatchingFolderPaths,
  filterTreeByQuery,
  filtersActive,
  flattenTree,
  sortHostTree,
  type FilterState,
  type SortKey,
} from "@/screens/hosts/navigation/hostTree";
import type { useHostsData } from "@/screens/hosts/useHostsData";
import { useDebouncedValue } from "@/utils/hooks";
import { filterGroupsWith, knownFilters, toggledFilter } from "./list-options";

export const NO_SELECTION = new Set<number>();

const STORAGE_SORT = "hostSortKey";
const STORAGE_FILTER = "hostFilterState";
const STORAGE_EXPANDED = "hostExpandedFolders";
const STORAGE_COLLAPSED_HOSTS = "hostCollapsedSubHosts";

/** Which hosts the list shows and in what order, kept between launches. */
export function useHostListView({
  hosts,
  folderColors,
  getHostStatus,
}: Pick<
  ReturnType<typeof useHostsData>,
  "hosts" | "folderColors" | "getHostStatus"
>) {
  const hostFilters = useHostFilters();
  const [searchQuery, setSearchQuery] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("default");
  const [filterState, setFilterState] = useState<FilterState>(DEFAULT_FILTERS);
  const [expandedPaths, setExpandedPaths] = useState<Set<string>>(new Set());
  // Hosts whose sub-hosts are hidden. Sub-hosts show by default.
  const [collapsedHosts, setCollapsedHosts] = useState<Set<number>>(new Set());
  const [prefsLoaded, setPrefsLoaded] = useState(false);
  // Set once folders were opened or closed, so a reload keeps that choice.
  const expansionInitializedRef = useRef(false);

  useEffect(() => {
    (async () => {
      try {
        const [savedSort, savedFilter, savedExpanded, savedCollapsed] =
          await Promise.all([
            AsyncStorage.getItem(STORAGE_SORT),
            AsyncStorage.getItem(STORAGE_FILTER),
            AsyncStorage.getItem(STORAGE_EXPANDED),
            AsyncStorage.getItem(STORAGE_COLLAPSED_HOSTS),
          ]);
        if (savedCollapsed) {
          setCollapsedHosts(new Set(JSON.parse(savedCollapsed) as number[]));
        }
        if (savedSort) setSortKey(savedSort as SortKey);
        if (savedFilter) setFilterState(JSON.parse(savedFilter) as FilterState);
        if (savedExpanded) {
          setExpandedPaths(new Set(JSON.parse(savedExpanded) as string[]));
          expansionInitializedRef.current = true;
        }
      } catch {
        // best effort
      } finally {
        setPrefsLoaded(true);
      }
    })();
  }, []);

  const tree = useMemo(
    () => buildHostTree(hosts, folderColors),
    [hosts, folderColors],
  );
  // Waits for typing to stop, so a big list is filtered once per word.
  const q = useDebouncedValue(searchQuery, 150).trim().toLowerCase();

  const filterGroups = useMemo(
    () => filterGroupsWith(hostFilters),
    [hostFilters],
  );

  const visibleTree = useMemo(() => {
    const matchers = Object.fromEntries(
      hostFilters.map((f) => [f.value, f.matches]),
    );
    const activeFilters = knownFilters(filterState, hostFilters);
    let nodes = applyFilters(tree, activeFilters, getHostStatus, matchers);
    nodes = filterTreeByQuery(nodes, q);
    return sortHostTree(nodes, sortKey, getHostStatus);
  }, [tree, filterState, q, sortKey, getHostStatus, hostFilters]);

  // Open every folder the first time hosts load.
  useEffect(() => {
    if (!prefsLoaded || expansionInitializedRef.current) return;
    if (tree.length === 0) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setExpandedPaths(new Set(collectFolderPaths(tree)));
    expansionInitializedRef.current = true;
  }, [prefsLoaded, tree]);

  // A search opens matching folders without changing the saved set.
  const effectiveExpanded = useMemo(() => {
    if (!q) return expandedPaths;
    const next = new Set(expandedPaths);
    collectMatchingFolderPaths(tree, q).forEach((p) => next.add(p));
    return next;
  }, [q, expandedPaths, tree]);

  // A search shows every matching sub-host.
  const rows = useMemo(
    () =>
      flattenTree(
        visibleTree,
        effectiveExpanded,
        q ? NO_SELECTION : collapsedHosts,
      ),
    [visibleTree, effectiveExpanded, q, collapsedHosts],
  );

  const toggleHost = useCallback((hostId: number) => {
    setCollapsedHosts((prev) => {
      const next = new Set(prev);
      if (next.has(hostId)) next.delete(hostId);
      else next.add(hostId);
      AsyncStorage.setItem(
        STORAGE_COLLAPSED_HOSTS,
        JSON.stringify([...next]),
      ).catch(() => {});
      return next;
    });
  }, []);

  const toggleFolder = useCallback((path: string) => {
    setExpandedPaths((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      AsyncStorage.setItem(STORAGE_EXPANDED, JSON.stringify([...next])).catch(
        () => {},
      );
      return next;
    });
  }, []);

  const saveFilters = (next: FilterState) => {
    setFilterState(next);
    AsyncStorage.setItem(STORAGE_FILTER, JSON.stringify(next)).catch(() => {});
  };
  const toggleFilter = (group: keyof FilterState, value: string) =>
    saveFilters(toggledFilter(filterState, group, value));
  const changeSort = (key: SortKey) => {
    setSortKey(key);
    AsyncStorage.setItem(STORAGE_SORT, key).catch(() => {});
  };

  const allTags = useMemo(() => collectAllTags(hosts), [hosts]);
  const isFilterActive = filtersActive(filterState);
  const chips = (Object.keys(filterState) as (keyof FilterState)[]).flatMap(
    (group) =>
      (filterState[group] as string[]).map((value) => ({ group, value })),
  );

  return {
    searchQuery,
    setSearchQuery,
    q,
    sortKey,
    changeSort,
    filterState,
    filterGroups,
    isFilterActive,
    chips,
    allTags,
    toggleFilter,
    clearFilters: () => saveFilters(DEFAULT_FILTERS),
    rows,
    toggleHost,
    toggleFolder,
  };
}
