import { createElement } from "react";
import type { LucideIcon } from "lucide-react-native";
import { LUCIDE_ICONS } from "./lucide-icons";

function load(name: string): LucideIcon | undefined {
  if (!Object.prototype.hasOwnProperty.call(LUCIDE_ICONS, name)) return;
  const loaded = LUCIDE_ICONS[name]() as { default?: LucideIcon };
  return loaded.default ?? (loaded as unknown as LucideIcon);
}

/**
 * The Lucide icon a plugin's manifest names, or a plain block. Only that one
 * icon is loaded.
 */
export function pluginIcon(name: string | undefined): LucideIcon {
  // Manifests may use the LucideBox or BoxIcon spelling.
  const found =
    name && (load(name) ?? load(name.replace(/^Lucide|Icon$/g, "")));
  return found || load("Blocks")!;
}

export function PluginIcon({
  name,
  size,
  color,
}: {
  name: string | undefined;
  size?: number;
  color?: string;
}) {
  return createElement(pluginIcon(name), { size, color });
}
