import { View } from "react-native";
import {
  FileDirectoryIcon,
  HistoryIcon,
  HomeIcon,
  ServerIcon,
  StarIcon,
  TrashIcon,
  XIcon,
} from "@/ui/icons";
import { Label, NavRow } from "@/ui";
import { useThemeColor } from "@/contexts/ThemeContext";
import type { PathHistory } from "./path-history";
import { t } from "@/i18n";

/** Folders one press away: home, the host's own, and the ones used before. */
export function PlacesList({
  path,
  home,
  start,
  history,
  onOpen,
  onTrash,
  onClear,
}: {
  path: string;
  home: string | null;
  /** The folder this host opens first. */
  start?: string | null;
  history: PathHistory;
  onOpen: (path: string) => void;
  onTrash?: () => void;
  onClear?: () => void;
}) {
  const color = useThemeColor();
  const row = (
    key: string,
    Icon: typeof HomeIcon,
    label: string,
    target: string,
  ) => (
    <NavRow
      key={key}
      label={label}
      icon={<Icon color={color(path === target ? "selected-fg" : "fg-dim")} />}
      selected={path === target}
      onPress={() => onOpen(target)}
    />
  );
  const past = [...history.frequent, ...history.recent];
  return (
    <View>
      {home ? row("home", HomeIcon, t("fileManager.places.home"), home) : null}
      {start && start !== "/" && start !== home
        ? row("start", FileDirectoryIcon, start, start)
        : null}
      {row("root", ServerIcon, t("fileManager.places.root"), "/")}
      {onTrash ? (
        <NavRow
          label={t("fileManager.trash")}
          icon={<TrashIcon color={color("fg-dim")} />}
          onPress={onTrash}
        />
      ) : null}
      {past.length ? (
        <>
          <Label className="px-3 pb-1 pt-4">
            {t("fileManager.places.usedBefore")}
          </Label>
          {history.frequent.map((p) => row(`f:${p}`, StarIcon, p, p))}
          {history.recent.map((p) => row(`r:${p}`, HistoryIcon, p, p))}
          {onClear ? (
            <NavRow
              label={t("fileManager.companionFiles.clearHistory")}
              icon={<XIcon color={color("fg-dim")} />}
              dimmed
              onPress={onClear}
            />
          ) : null}
        </>
      ) : null}
    </View>
  );
}
