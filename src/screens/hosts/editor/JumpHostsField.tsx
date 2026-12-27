import { useMemo, useState } from "react";
import { View } from "react-native";
import { ArrowDownIcon, ArrowUpIcon, XIcon } from "@/ui/icons";
import {
  LongRows,
  AddButton,
  Card,
  Field,
  IconButton,
  Input,
  ListRow,
  Rows,
  Sheet,
  SheetBody,
  SheetRow,
  Text,
} from "@/ui";
import type { SSHHost } from "@/types";
import { canJumpThrough } from "./model";
import { t } from "@/i18n";

export function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

function label(host: SSHHost | undefined, id: number) {
  if (!host) return t("hosts.editor.jumpHostsField.missingHost", { id });
  return host.name || `${host.username}@${host.ip}`;
}

export function JumpHostsField({
  value,
  onChange,
  selfId,
  hosts,
}: {
  value: number[];
  onChange: (next: number[]) => void;
  selfId?: number;
  hosts: SSHHost[];
}) {
  const [picking, setPicking] = useState(false);
  const [query, setQuery] = useState("");
  const byId = useMemo(() => new Map(hosts.map((h) => [h.id, h])), [hosts]);
  const choices = useMemo(() => {
    const q = query.trim().toLowerCase();
    return hosts
      .filter((h) => !value.includes(h.id))
      .filter((h) => canJumpThrough(h, selfId, byId))
      .filter(
        (h) =>
          !q ||
          (h.name ?? "").toLowerCase().includes(q) ||
          h.ip.toLowerCase().includes(q),
      );
  }, [hosts, value, selfId, byId, query]);

  return (
    <Field
      label={t("hosts.editor.jumpHostsField.jumpHosts")}
      hint={
        value.length > 0
          ? t("hosts.editor.jumpHostsField.connectsThroughTheseInOrder")
          : t("hosts.editor.jumpHostsField.reachThisHostThroughOther")
      }
    >
      {value.length > 0 ? (
        <Card>
          <Rows>
            {value.map((id, index) => (
              <ListRow
                key={id}
                title={`${index + 1}. ${label(byId.get(id), id)}`}
                trailing={
                  <View className="flex-row items-center">
                    <IconButton
                      icon={ArrowUpIcon}
                      label={t("hosts.editor.jumpHostsField.moveUp")}
                      disabled={index === 0}
                      onPress={() =>
                        onChange(moveItem(value, index, index - 1))
                      }
                    />
                    <IconButton
                      icon={ArrowDownIcon}
                      label={t("hosts.editor.jumpHostsField.moveDown")}
                      disabled={index === value.length - 1}
                      onPress={() =>
                        onChange(moveItem(value, index, index + 1))
                      }
                    />
                    <IconButton
                      icon={XIcon}
                      label={t("hosts.editor.jumpHostsField.removeJumpHost")}
                      onPress={() => onChange(value.filter((v) => v !== id))}
                    />
                  </View>
                }
              />
            ))}
          </Rows>
        </Card>
      ) : null}
      <AddButton variant="normal" onPress={() => setPicking(true)}>
        {t("hosts.editor.jumpHostsField.addJumpHost")}
      </AddButton>

      <Sheet
        visible={picking}
        onClose={() => {
          setPicking(false);
          setQuery("");
        }}
        title={t("hosts.editor.jumpHostsField.addJumpHost")}
        description={t("hosts.editor.jumpHostsField.pickASavedHostTo")}
        scroll
      >
        <SheetBody>
          <Input
            value={query}
            onChangeText={setQuery}
            placeholder={t("hosts.editor.jumpHostsField.searchHosts")}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {choices.length === 0 ? (
            <Text className="py-3 text-small text-fg-dim">
              {t("hosts.editor.jumpHostsField.noOtherHostsToPick")}
            </Text>
          ) : (
            <LongRows items={choices}>
              {(h) => (
                <SheetRow
                  label={h.name || h.ip}
                  description={`${h.username ? `${h.username}@` : ""}${h.ip}:${h.port}`}
                  onPress={() => {
                    onChange([...value, h.id]);
                    setPicking(false);
                    setQuery("");
                  }}
                />
              )}
            </LongRows>
          )}
        </SheetBody>
      </Sheet>
    </Field>
  );
}
