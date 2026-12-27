import {
  FILTER_GROUPS,
  filterGroupsWith,
  filterLabel,
  knownFilters,
  toggledFilter,
} from "@/screens/hosts/list-options";
import { DEFAULT_FILTERS } from "@/screens/hosts/navigation/hostTree";

const extra = [
  { group: "features", value: "docker", label: "Docker" },
  { group: "protocol", value: "rdp", label: "RDP" },
];

describe("host list options", () => {
  it("adds feature filters to their group without changing the built in ones", () => {
    const groups = filterGroupsWith(extra);
    const values = (group: string) =>
      groups.find((g) => g.group === group)?.options.map((o) => o.value);
    expect(values("protocol")).toEqual(["ssh", "rdp"]);
    expect(values("features")).toEqual(["docker"]);
    expect(FILTER_GROUPS.find((g) => g.group === "features")?.options).toEqual(
      [],
    );
  });

  it("drops saved filters of features that are off", () => {
    const state = {
      ...DEFAULT_FILTERS,
      tags: ["prod"],
      protocol: ["ssh", "vnc"],
      features: ["docker", "gone"],
    };
    expect(knownFilters(state, extra)).toEqual({
      ...state,
      protocol: ["ssh"],
      features: ["docker"],
    });
  });

  it("names a chip after its option, or its value when there is none", () => {
    const groups = filterGroupsWith(extra);
    expect(filterLabel(groups, "features", "docker")).toBe("Docker");
    expect(filterLabel(groups, "tags", "ssh")).toBe("ssh");
    expect(filterLabel(groups, "features", "gone")).toBe("gone");
  });

  it("turns a filter on and back off", () => {
    const on = toggledFilter(DEFAULT_FILTERS, "tags", "prod");
    expect(on.tags).toEqual(["prod"]);
    expect(toggledFilter(on, "tags", "prod").tags).toEqual([]);
    expect(DEFAULT_FILTERS.tags).toEqual([]);
  });
});
