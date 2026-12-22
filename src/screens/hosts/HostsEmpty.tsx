import { View } from "react-native";
import { useRouter } from "expo-router";
import { useAppContext } from "@/contexts/AppContext";
import { useSettingsLinks } from "@/core/features";
import { AddButton, Button, EmptyState } from "@/ui";
import { DownloadIcon, SearchIcon, ServerIcon } from "@/ui/icons";
import { t as tr } from "@/i18n";

/** The list before the first host, with every way to get one. */
export function NoHosts({
  onAddHost,
  onQuickConnect,
}: {
  onAddHost: () => void;
  onQuickConnect?: () => void;
}) {
  const router = useRouter();
  const { openAuthFlow } = useAppContext();
  // Hosts can be imported from a feature's settings screen, when one is there.
  const importLink = useSettingsLinks().find((l) => /import/i.test(l.label));
  return (
    <EmptyState
      icon={ServerIcon}
      title={tr("hosts.noHostsYet")}
      hint={tr("hosts.addAHostToConnect")}
      action={
        <View className="items-center gap-2">
          {/* The action row above has the main button. */}
          <AddButton variant="normal" onPress={onAddHost}>
            {tr("hosts.addHost")}
          </AddButton>
          {onQuickConnect ? (
            <Button variant="normal" onPress={onQuickConnect}>
              {tr("hosts.quickConnect2")}
            </Button>
          ) : null}
          {importLink ? (
            <Button
              variant="ghost"
              onPress={() => router.push(importLink.href as never)}
              icon={<DownloadIcon />}
            >
              {importLink.label}
            </Button>
          ) : null}
          <Button variant="ghost" onPress={() => openAuthFlow("server")}>
            {tr("hosts.linkAServer")}
          </Button>
        </View>
      }
    />
  );
}

export function NoMatches({ onClear }: { onClear: () => void }) {
  return (
    <EmptyState
      icon={SearchIcon}
      title={tr("hosts.noHostsMatch")}
      action={
        <Button variant="normal" onPress={onClear}>
          {tr("hosts.clearSearchAndFilters")}
        </Button>
      }
    />
  );
}
