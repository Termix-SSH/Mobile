import { useCallback, useMemo, useState } from "react";
import { View } from "react-native";
import { useThemeColor } from "@/contexts/ThemeContext";
import { useTerminalSessions } from "@/contexts/TerminalSessionsContext";
import { useLiveList, useRepositories } from "@/core/data/hooks";
import type { ToolDef } from "@/core/features";
import { HostPicker } from "@/screens/tools/HostPicker";
import { FindHeading, FindPanel, ListRow, SearchBox, Text } from "@/ui";
import { rankPalette, SECTION_TITLES } from "./search";
import { palette, usePaletteOpen } from "./store";
import { usePaletteItems } from "./usePaletteItems";
import { t } from "@/i18n";

/** Find anything: hosts, pages, actions and settings from any screen. */
export function CommandPalette() {
  const open = usePaletteOpen();
  if (!open) return null;
  return <PaletteView />;
}

function PaletteView() {
  const color = useThemeColor();
  const [query, setQuery] = useState("");
  const [tool, setTool] = useState<ToolDef | null>(null);
  const close = useCallback(() => palette.close(), []);
  const items = usePaletteItems({ close, pickHost: setTool });
  const groups = useMemo(() => rankPalette(items, query), [items, query]);

  return (
    <>
      <FindPanel
        onClose={close}
        search={
          <SearchBox
            autoFocus
            placeholder={t("shell.search")}
            value={query}
            onChangeText={setQuery}
            returnKeyType="go"
            onSubmitEditing={() => groups[0]?.items[0]?.run()}
          />
        }
      >
        {groups.length === 0 ? (
          <Text className="p-3 text-normal text-fg-dim">
            {query
              ? t("palette.commandPalette.nothingMatches")
              : t("palette.commandPalette.typeToSearch")}
          </Text>
        ) : (
          groups.map((group) => (
            <View key={group.section}>
              <FindHeading>{SECTION_TITLES[group.section]}</FindHeading>
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <ListRow
                    key={item.id}
                    title={item.label}
                    icon={
                      Icon ? (
                        <Icon size={16} color={color("fg-dim")} />
                      ) : undefined
                    }
                    meta={item.detail || undefined}
                    onPress={item.run}
                  />
                );
              })}
            </View>
          ))
        )}
      </FindPanel>
      <ToolHostPicker tool={tool} onDone={() => setTool(null)} close={close} />
    </>
  );
}

function ToolHostPicker({
  tool,
  onDone,
  close,
}: {
  tool: ToolDef | null;
  onDone: () => void;
  close: () => void;
}) {
  const repos = useRepositories();
  const hosts = useLiveList(repos.hosts, () => repos.hosts.list(), [repos]);
  const { navigateToSessions } = useTerminalSessions();
  const pickable = useMemo(
    () => (tool ? hosts.data.filter((h) => tool.isAvailable?.(h) ?? true) : []),
    [tool, hosts.data],
  );
  return (
    <HostPicker
      visible={tool !== null}
      title={tool?.label ?? ""}
      hosts={pickable}
      onClose={onDone}
      onPick={(host) => {
        const type = tool?.tabType;
        onDone();
        close();
        if (type) void navigateToSessions(host, type);
      }}
    />
  );
}
