import { useMemo } from "react";
import { useTools, type FeatureIcon, type ToolDef } from "@/core/features";
import { TABS, tabHref } from "./tabs";

/** A page the sidebar can pin. */
export interface ShellPage {
  id: string;
  label: string;
  icon: FeatureIcon;
  /** The path while it shows, to mark its row. */
  path?: string;
  /** Set for the main tabs. */
  tab?: string;
  /** Set for the tools: some open a page, some ask for a host. */
  tool?: ToolDef;
}

/** The hosts have a row of their own that can't be taken off. */
const MAIN: ShellPage[] = TABS.filter((tab) => tab.name !== "hosts").map(
  ({ name, label, icon }) => ({
    id: name,
    label,
    icon,
    path: `/${name}`,
    tab: tabHref(name),
  }),
);

export function pagesWith(tools: ToolDef[]): ShellPage[] {
  return [
    ...MAIN,
    ...tools
      .filter((tool) => tool.tabType || tool.href)
      .map((tool) => ({
        id: tool.id,
        label: tool.label,
        icon: tool.icon,
        path: tool.tabType ? undefined : tool.href,
        tool,
      })),
  ];
}

/** Every page that can be pinned, for this account's features. */
export function usePages(): ShellPage[] {
  const tools = useTools();
  return useMemo(() => pagesWith(tools), [tools]);
}

/** The pinned pages in their order. A page whose feature is off waits. */
export function pinnedPages(pages: ShellPage[], pinned: string[]): ShellPage[] {
  return pinned.flatMap((id) => pages.find((page) => page.id === id) ?? []);
}
