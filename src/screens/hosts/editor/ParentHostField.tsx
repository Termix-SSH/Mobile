import { useMemo, useState } from "react";
import { View } from "react-native";
import { ChevronDownIcon, XIcon } from "@/ui/icons";
import {
  LongRows,
  Button,
  Field,
  IconButton,
  Input,
  Sheet,
  SheetBody,
  SheetRow,
  Text,
} from "@/ui";
import type { SSHHost } from "@/types";
import { parentChoices } from "./model";
import { t } from "@/i18n";

const hostLabel = (host: SSHHost) =>
  host.name || `${host.username ? `${host.username}@` : ""}${host.ip}`;

/** Picks the host the `moving` hosts go under. */
export function ParentHostSheet({
  visible,
  hosts,
  moving,
  selected,
  title = t("hosts.editor.parentHostField.parentHost"),
  onPick,
  onClose,
}: {
  visible: boolean;
  hosts: SSHHost[];
  /** Hosts being placed; they and their sub-hosts can't be picked. */
  moving: number[];
  selected?: number | null;
  title?: string;
  onPick: (hostId: number) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const choices = useMemo(() => {
    const q = query.trim().toLowerCase();
    return parentChoices(hosts, moving).filter(
      (h) =>
        !q ||
        (h.name ?? "").toLowerCase().includes(q) ||
        h.ip.toLowerCase().includes(q),
    );
  }, [hosts, moving, query]);
  const close = () => {
    setQuery("");
    onClose();
  };

  return (
    <Sheet
      visible={visible}
      onClose={close}
      title={title}
      description={t("hosts.editor.parentHostField.theHostShowsNestedUnder")}
      scroll
    >
      <SheetBody>
        <Input
          value={query}
          onChangeText={setQuery}
          placeholder={t("hosts.editor.parentHostField.searchHosts")}
          autoCapitalize="none"
          autoCorrect={false}
        />
        {choices.length === 0 ? (
          <Text className="py-3 text-small text-fg-dim">
            {t("hosts.editor.parentHostField.noHostsToPickA")}
          </Text>
        ) : (
          <LongRows items={choices}>
            {(h) => (
              <SheetRow
                label={hostLabel(h)}
                description={`${h.username ? `${h.username}@` : ""}${h.ip}:${h.port}`}
                selected={h.id === selected}
                onPress={() => {
                  setQuery("");
                  onPick(h.id);
                }}
              />
            )}
          </LongRows>
        )}
      </SheetBody>
    </Sheet>
  );
}

/** The host editor's parent host choice, in place of a folder. */
export function ParentHostField({
  value,
  onChange,
  selfId,
  hosts,
}: {
  value: number | null;
  onChange: (next: number | null) => void;
  selfId?: number;
  hosts: SSHHost[];
}) {
  const [picking, setPicking] = useState(false);
  const parent = value != null ? hosts.find((h) => h.id === value) : undefined;

  return (
    <Field
      label={t("hosts.editor.parentHostField.parentHost")}
      hint={t("hosts.editor.parentHostField.subHostsFollowTheFolder")}
    >
      <View className="flex-row items-center gap-1">
        <Button
          variant="normal"
          className="min-w-0 flex-1"
          onPress={() => setPicking(true)}
          accessibilityLabel={t("hosts.editor.parentHostField.pickParentHost")}
          icon={<ChevronDownIcon />}
        >
          {parent
            ? hostLabel(parent)
            : value != null
              ? t("hosts.editor.parentHostField.missingHost", { value })
              : t("hosts.editor.parentHostField.pickAHost")}
        </Button>
        {value != null ? (
          <IconButton
            icon={XIcon}
            label={t("hosts.editor.parentHostField.clearParentHost")}
            onPress={() => onChange(null)}
          />
        ) : null}
      </View>
      <ParentHostSheet
        visible={picking}
        hosts={hosts}
        moving={selfId !== undefined ? [selfId] : []}
        selected={value}
        onPick={(id) => {
          setPicking(false);
          onChange(id);
        }}
        onClose={() => setPicking(false)}
      />
    </Field>
  );
}
