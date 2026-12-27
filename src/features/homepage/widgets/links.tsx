import { useCallback, useState } from "react";
import { View } from "react-native";
import { LinkExternalIcon } from "@/ui/icons";
import { useThemeColor } from "@/contexts/ThemeContext";
import { usePoll } from "@/core/exec";
import { Button, ListRow, SearchBox, Text, Tile } from "@/ui";
import { fetchServiceLinks, type ServiceLink } from "../api";
import {
  bool,
  Empty,
  list,
  num,
  openUrl,
  PingDot,
  ServiceIcon,
  str,
  usePings,
  type WidgetProps,
} from "./shared";
import { t as tr } from "@/i18n";

interface Service {
  label: string;
  url: string;
  imageUrl?: string;
}

const hostOf = (url: string) => {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
};

/** Icon tiles with an up or down dot, a few to a row. */
export function TileGrid({
  tiles,
  columns,
  showLabels = true,
  props,
}: {
  tiles: Service[];
  columns: number;
  showLabels?: boolean;
  props: WidgetProps;
}) {
  const pings = usePings(
    props.client,
    tiles.map((t) => t.url),
    props,
  );
  if (tiles.length === 0)
    return <Empty>{tr("homepage.widgets.links.noServicesYet")}</Empty>;
  // Phones fit four at most.
  const cols = Math.min(Math.max(columns, 2), 4);
  const width = `${100 / cols}%` as const;
  return (
    <View className="flex-row flex-wrap p-1">
      {tiles.map((tile, index) => (
        <View key={`${tile.url}:${index}`} style={{ width }}>
          <Tile
            label={tile.label}
            hideLabel={!showLabels}
            accessibilityRole="link"
            onPress={() => openUrl(tile.url)}
            icon={
              <View>
                <ServiceIcon label={tile.label} imageUrl={tile.imageUrl} />
                <View className="absolute -right-1 -top-1">
                  <PingDot result={pings[tile.url]} />
                </View>
              </View>
            }
          />
        </View>
      ))}
    </View>
  );
}

export function ServiceGridWidget(props: WidgetProps) {
  const { config } = props.item;
  const tiles = list<Service>(config.services).filter(
    (s) => typeof s.url === "string",
  );
  return (
    <TileGrid
      tiles={tiles.map((s) => ({
        label: str(s.label, hostOf(s.url)),
        url: s.url,
        imageUrl: str(s.imageUrl) || undefined,
      }))}
      columns={num(config.columns, 4)}
      showLabels={bool(config.showLabels, true)}
      props={props}
    />
  );
}

export function ServiceLinkWidget(props: WidgetProps) {
  const { item } = props;
  const url = str(item.config.url);
  const pings = usePings(props.client, url ? [url] : [], props);
  if (!url) return <Empty>{tr("homepage.widgets.links.noLinkSet")}</Empty>;
  const label = item.title || hostOf(url);
  return (
    <ListRow
      title={label}
      icon={
        bool(item.config.showImage, true) ? (
          <ServiceIcon
            label={label}
            imageUrl={str(item.config.imageUrl) || undefined}
            size={20}
          />
        ) : undefined
      }
      meta={str(item.config.description) || hostOf(url)}
      trailing={<PingDot result={pings[url]} />}
      onPress={() => openUrl(url)}
    />
  );
}

function LinkRows({
  links,
}: {
  links: { label: string; url: string; description?: string }[];
}) {
  const color = useThemeColor();
  if (links.length === 0)
    return <Empty>{tr("homepage.widgets.links.noLinksYet")}</Empty>;
  return (
    <View>
      {links.map((link, index) => (
        <ListRow
          key={`${link.url}:${index}`}
          title={link.label || hostOf(link.url)}
          meta={link.description || hostOf(link.url)}
          trailing={<LinkExternalIcon size={16} color={color("fg-dim")} />}
          onPress={() => openUrl(link.url)}
        />
      ))}
    </View>
  );
}

const asLinks = (v: unknown) =>
  list<{ label?: unknown; url?: unknown; description?: unknown }>(v)
    .filter((l) => typeof l.url === "string")
    .map((l) => ({
      label: str(l.label),
      url: str(l.url),
      description: str(l.description) || undefined,
    }));

export function BookmarkListWidget({ item }: WidgetProps) {
  return <LinkRows links={asLinks(item.config.links)} />;
}

export function LinkTreeWidget({ item }: WidgetProps) {
  const sections = list<{ heading?: unknown; links?: unknown }>(
    item.config.sections,
  );
  if (sections.length === 0)
    return <Empty>{tr("homepage.widgets.links.noLinksYet")}</Empty>;
  return (
    <View>
      {sections.map((section, index) => (
        <View key={index}>
          {str(section.heading) ? (
            <Text className="px-3 pb-1 pt-2 text-small text-fg-dim">
              {str(section.heading)}
            </Text>
          ) : null}
          <LinkRows links={asLinks(section.links)} />
        </View>
      ))}
    </View>
  );
}

/** The plugin's own service links, the ones the desktop dashboard shows. */
export function ServiceLinksWidget(props: WidgetProps) {
  const [links, setLinks] = useState<ServiceLink[] | null>(null);
  const load = useCallback(async () => {
    setLinks(await fetchServiceLinks(props.client).catch(() => []));
  }, [props.client]);
  usePoll(load, {
    intervalMs: 5 * 60_000,
    enabled: props.active,
    restartKey: props.refreshKey,
  });
  if (!links) return null;
  const max = num(props.item.config.maxItems, 0);
  const shown = max > 0 ? links.slice(0, max) : links;
  return (
    <TileGrid
      tiles={shown.map((l) => ({
        label: l.label || hostOf(l.url),
        url: l.url,
      }))}
      columns={4}
      props={props}
    />
  );
}

const ENGINES: Record<string, string> = {
  google: "https://www.google.com/search?q={q}",
  duckduckgo: "https://duckduckgo.com/?q={q}",
  bing: "https://www.bing.com/search?q={q}",
};

function WebSearch({
  placeholder,
  onSubmit,
}: {
  placeholder: string;
  onSubmit: (query: string) => void;
}) {
  const [query, setQuery] = useState("");
  const submit = () => {
    if (!query.trim()) return;
    onSubmit(query.trim());
    setQuery("");
  };
  return (
    <SearchBox
      value={query}
      onChangeText={setQuery}
      onSubmitEditing={submit}
      placeholder={placeholder}
    />
  );
}

export function SearchBarWidget({ item }: WidgetProps) {
  const engine = str(item.config.engine, "google");
  const template =
    engine === "custom" ? str(item.config.customUrl) : ENGINES[engine];
  if (!template)
    return <Empty>{tr("homepage.widgets.links.noSearchEngineSet")}</Empty>;
  return (
    <View className="p-3">
      <WebSearch
        placeholder={
          str(item.config.placeholder) || tr("homepage.widgets.links.search")
        }
        onSubmit={(q) =>
          openUrl(template.replace("{q}", encodeURIComponent(q)))
        }
      />
    </View>
  );
}

export function SearchLinksWidget({ item }: WidgetProps) {
  const shortcuts = list<{ label?: unknown; queryTemplate?: unknown }>(
    item.config.shortcuts,
  ).filter((s) => typeof s.queryTemplate === "string");
  const [picked, setPicked] = useState(0);
  if (shortcuts.length === 0)
    return <Empty>{tr("homepage.widgets.links.noShortcutsYet")}</Empty>;
  const current = shortcuts[Math.min(picked, shortcuts.length - 1)];
  return (
    <View className="gap-2 p-3">
      <View className="flex-row flex-wrap gap-2">
        {shortcuts.map((s, index) => (
          <Button
            key={index}
            size="sm"
            variant="normal"
            active={index === picked}
            onPress={() => setPicked(index)}
          >
            {str(s.label, tr("homepage.widgets.links.search"))}
          </Button>
        ))}
      </View>
      <WebSearch
        placeholder={tr("homepage.widgets.links.search2", {
          label: str(current.label),
        }).trim()}
        onSubmit={(q) =>
          openUrl(
            str(current.queryTemplate).replace("{q}", encodeURIComponent(q)),
          )
        }
      />
    </View>
  );
}
