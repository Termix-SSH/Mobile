import { View } from "react-native";
import type { SSHHost } from "@/types";
import { LongRows, Button, Checkbox, ListRow, Sheet } from "@/ui";
import { t } from "@/i18n";

/** Pick any number of hosts. The caller owns the selection. */
export function HostPicker({
  visible,
  title,
  hosts,
  selected,
  onChange,
  onClose,
}: {
  visible: boolean;
  title: string;
  hosts: SSHHost[];
  selected: Set<number>;
  onChange: (next: Set<number>) => void;
  onClose: () => void;
}) {
  const toggle = (id: number) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onChange(next);
  };
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={title}
      scroll
      footer={
        <View className="flex-row gap-2">
          <Button
            variant="normal"
            className="flex-1"
            onPress={() =>
              onChange(
                selected.size === hosts.length
                  ? new Set()
                  : new Set(hosts.map((h) => h.id)),
              )
            }
          >
            {selected.size === hosts.length
              ? t("snippets.hostPicker.selectNone")
              : t("snippets.hostPicker.selectAll")}
          </Button>
          <Button className="flex-1" onPress={onClose}>
            {t("snippets.hostPicker.done")}
          </Button>
        </View>
      }
    >
      <LongRows items={hosts}>
        {(host) => (
          <ListRow
            title={host.name || host.ip}
            meta={`${host.username ? `${host.username}@` : ""}${host.ip}:${host.port}`}
            leading={
              <Checkbox
                checked={selected.has(host.id)}
                onChange={() => toggle(host.id)}
                accessibilityLabel={host.name || host.ip}
              />
            }
            onPress={() => toggle(host.id)}
          />
        )}
      </LongRows>
    </Sheet>
  );
}
