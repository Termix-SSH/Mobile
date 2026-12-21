import { pluginIcon } from "@/features/plugin-webview/PluginIcon";
import { LUCIDE_ICONS } from "@/features/plugin-webview/lucide-icons";

const icon = (file: string) => {
  const loaded = require(`lucide-react-native/icons/${file}`);
  return loaded.default ?? loaded;
};

describe("pluginIcon", () => {
  it("finds icons by name, old names included", () => {
    expect(pluginIcon("Fingerprint")).toBe(icon("fingerprint-pattern"));
    expect(pluginIcon("Trash2")).toBe(icon("trash-2"));
    expect(pluginIcon("LucideTrash2")).toBe(icon("trash-2"));
    expect(pluginIcon("Trash2Icon")).toBe(icon("trash-2"));
  });

  it("falls back to a block", () => {
    const block = icon("blocks");
    expect(pluginIcon(undefined)).toBe(block);
    expect(pluginIcon("NoSuchIcon")).toBe(block);
    expect(pluginIcon("createLucideIcon")).toBe(block);
    expect(pluginIcon("toString")).toBe(block);
  });

  it("can load every name in its list", () => {
    for (const load of Object.values(LUCIDE_ICONS)) expect(load()).toBeTruthy();
  });
});
