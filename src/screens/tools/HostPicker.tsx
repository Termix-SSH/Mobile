import { useMemo, useState } from "react";
import { ServerIcon } from "@/ui/icons";
import type { SSHHost } from "@/types";
import { EmptyState, ListRow, SearchBox, Sheet, LongRows } from "@/ui";
import { t } from "@/i18n";

/** Hosts whose name, address, user, folder or tags hold the query. */
export function matchHosts(hosts: SSHHost[], query: string): SSHHost[] {
  const q = query.trim().toLowerCase();
  const sorted = [...hosts].sort((a, b) =>
    (a.name || a.ip).localeCompare(b.name || b.ip),
  );
  if (!q) return sorted;
  return sorted.filter((h) =>
    [h.name, h.ip, h.username, h.folder, ...(h.tags ?? [])]
      .filter(Boolean)
      .some((v) => String(v).toLowerCase().includes(q)),
  );
}

/** Asks which host to open a tool on. */
export function HostPicker({
  visible,
  title,
  hosts,
  onPick,
  onClose,
}: {
  visible: boolean;
  title: string;
  hosts: SSHHost[];
  onPick: (host: SSHHost) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const shown = useMemo(() => matchHosts(hosts, query), [hosts, query]);

  return (
    <Sheet
      visible={visible}
      onClose={() => {
        setQuery("");
        onClose();
      }}
      title={title}
      description={t("tools.hostPicker.pickAHost")}
      scroll
      toolbar={
        <SearchBox
          placeholder={t("tools.hostPicker.searchHosts")}
          value={query}
          onChangeText={setQuery}
        />
      }
    >
      {shown.length === 0 ? (
        <EmptyState
          icon={ServerIcon}
          title={
            hosts.length
              ? t("tools.hostPicker.noHostsMatch")
              : t("tools.hostPicker.noHostsCanUseThis")
          }
          hint={hosts.length ? undefined : t("tools.hostPicker.turnItOnForA")}
        />
      ) : (
        <LongRows items={shown}>
          {(host) => (
            <ListRow
              title={host.name || host.ip}
              meta={`${host.username ? `${host.username}@` : ""}${host.ip}`}
              onPress={() => {
                setQuery("");
                onPick(host);
              }}
            />
          )}
        </LongRows>
      )}
    </Sheet>
  );
}
