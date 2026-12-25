import { useEffect, useMemo, useRef, useState } from "react";
import { type TextInput, View } from "react-native";
import DraggableFlatList, {
  type RenderItemParams,
} from "react-native-draggable-flatlist";
import {
  CheckIcon,
  GrabberIcon,
  PencilIcon,
  ChevronUpIcon,
  ChevronDownIcon,
  TrashIcon,
  XIcon,
} from "@/ui/icons";
import {
  AddButton,
  BackButton,
  Button,
  Card,
  ChoiceRow,
  Field,
  IconButton,
  Input,
  KeyCap,
  Label,
  ListRow,
  Pane,
  Segmented,
  Sheet,
  SheetBody,
  Tabs,
  Text,
  useConfirm,
} from "@/ui";
import {
  addGroup,
  addKey,
  addRow,
  customKey,
  describeAction,
  reorder,
  setRows,
  updateGroup,
  updateRow,
  type CustomKind,
} from "./edit";
import { KEY_PALETTE, paletteKey, type KeyDef, type KeyLayout } from "./model";
import { t } from "@/i18n";

const PREFIXES = ["b", "a", "s", "q", "x", "space"].map((v) => ({
  value: v,
  label: t("terminal.keys.keyLayoutEditor.ctrl", {
    value: v === "space" ? "Space" : v.toUpperCase(),
  }),
}));

function paletteSection(key: KeyDef): string {
  const { action, id } = key;
  const section = (() => {
    if (action.type === "tmux" || id.startsWith("tmux")) return "tmux";
    if (action.type === "modifier") return "modifiers";
    if (action.type === "ctrl") return "ctrl";
    if (action.type === "command") return "actions";
    if (action.type === "key" && /^F\d+$/.test(action.name)) return "function";
    if (action.type === "key") return "keys";
    if (action.type === "text") return "symbols";
    return "other";
  })();
  return t(`terminal.keys.keyLayoutEditor.sections.${section}`);
}

type Level =
  | { kind: "rows" }
  | { kind: "groups"; rowId: string }
  | { kind: "keys"; rowId: string; groupId: string };

type Renaming = { kind: "row" | "group"; id: string; value: string } | null;

/** A name typed in place, instead of a sheet over the editor. */
function NameField({
  initial = "",
  placeholder,
  confirmLabel,
  onSubmit,
  onCancel,
}: {
  initial?: string;
  placeholder: string;
  confirmLabel: string;
  onSubmit: (value: string) => void;
  onCancel: () => void;
}) {
  const [value, setValue] = useState(initial);
  const input = useRef<TextInput>(null);
  useEffect(() => {
    const timer = setTimeout(() => input.current?.focus(), 50);
    return () => clearTimeout(timer);
  }, []);
  const submit = () => {
    if (value.trim()) onSubmit(value.trim());
  };
  return (
    <Pane
      edge="bottom"
      tone="frame"
      className="flex-row items-center gap-2 px-3 py-2"
    >
      <Input
        ref={input}
        containerClassName="flex-1"
        value={value}
        onChangeText={setValue}
        placeholder={placeholder}
        accessibilityLabel={placeholder}
        autoCorrect={false}
        returnKeyType="done"
        onSubmitEditing={submit}
      />
      <IconButton
        variant="primary"
        icon={CheckIcon}
        label={confirmLabel}
        disabled={!value.trim()}
        onPress={submit}
      />
      <IconButton
        icon={XIcon}
        label={t("terminal.keys.keyLayoutEditor.cancel")}
        onPress={onCancel}
      />
    </Pane>
  );
}

/** Hold and drag to move a row. */
function Grip({ drag }: { drag: () => void }) {
  return (
    <IconButton
      className="-ml-2"
      icon={GrabberIcon}
      label={t("terminal.keys.keyLayoutEditor.dragToReorder")}
      onLongPress={drag}
      delayLongPress={150}
    />
  );
}

/**
 * Edits a layout: rows, the groups in a row, the keys in a group. Hold the
 * grip to drag. Changes go to `onChange` as they happen.
 */
export function KeyLayoutEditor({
  layout,
  onChange,
  onReset,
  resetLabel = t("terminal.keys.keyLayoutEditor.resetToDefault"),
}: {
  layout: KeyLayout;
  onChange: (layout: KeyLayout) => void;
  onReset: () => void;
  resetLabel?: string;
}) {
  const confirm = useConfirm();
  const [wanted, setLevel] = useState<Level>({ kind: "rows" });
  const [renaming, setRenaming] = useState<Renaming>(null);
  const [adding, setAdding] = useState<"row" | "group" | null>(null);
  const [picking, setPicking] = useState(false);

  const row =
    wanted.kind !== "rows"
      ? layout.rows.find((r) => r.id === wanted.rowId)
      : undefined;
  const group =
    wanted.kind === "keys"
      ? row?.groups.find((g) => g.id === wanted.groupId)
      : undefined;
  // A row or group removed under us goes back up a level.
  const level: Level = !row
    ? { kind: "rows" }
    : wanted.kind === "keys" && !group
      ? { kind: "groups", rowId: row.id }
      : wanted;

  const remove = async (title: string, run: () => void) => {
    const ok = await confirm({
      title,
      confirmLabel: t("terminal.keys.keyLayoutEditor.remove2"),
    });
    if (ok) run();
  };

  /** The same as dragging the grip one place. */
  const moveItems = (
    index: number,
    count: number,
    move: (from: number, to: number) => void,
  ) => [
    {
      id: "up",
      label: t("terminal.keys.keyLayoutEditor.moveUp"),
      icon: ChevronUpIcon,
      disabled: index === 0,
      onPress: () => move(index, index - 1),
    },
    {
      id: "down",
      label: t("terminal.keys.keyLayoutEditor.moveDown"),
      icon: ChevronDownIcon,
      disabled: index === count - 1,
      onPress: () => move(index, index + 1),
    },
  ];
  const moveRow = (from: number, to: number) =>
    onChange(setRows(layout, reorder(layout.rows, from, to)));
  const moveGroup = (from: number, to: number) =>
    row &&
    onChange(
      updateRow(layout, row.id, (r) => ({
        ...r,
        groups: reorder(r.groups, from, to),
      })),
    );
  const moveKey = (from: number, to: number) =>
    row &&
    group &&
    onChange(
      updateGroup(layout, row.id, group.id, (g) => ({
        ...g,
        keys: reorder(g.keys, from, to),
      })),
    );

  const rowMenu = (kind: "row" | "group", id: string, name: string) => [
    {
      id: "rename",
      label: t("terminal.keys.keyLayoutEditor.rename"),
      icon: PencilIcon,
      onPress: () => setRenaming({ kind, id, value: name }),
    },
    ...(kind === "row"
      ? moveItems(
          layout.rows.findIndex((r) => r.id === id),
          layout.rows.length,
          moveRow,
        )
      : moveItems(
          row?.groups.findIndex((g) => g.id === id) ?? 0,
          row?.groups.length ?? 0,
          moveGroup,
        )),
    {
      id: "remove",
      label: t("terminal.keys.keyLayoutEditor.remove2"),
      icon: TrashIcon,
      destructive: true,
      onPress: () =>
        void remove(
          t(
            kind === "row"
              ? "terminal.keys.keyLayoutEditor.removeRow"
              : "terminal.keys.keyLayoutEditor.removeGroup",
            { name },
          ),
          () =>
            onChange(
              kind === "row"
                ? updateRow(layout, id, () => null)
                : updateGroup(layout, row!.id, id, () => null),
            ),
        ),
    },
  ];

  const header =
    level.kind === "rows" ? null : (
      <Pane
        edge="bottom"
        tone="frame"
        className="min-h-touch flex-row items-center gap-1 px-1"
      >
        <BackButton
          onPress={() =>
            setLevel(
              level.kind === "keys"
                ? { kind: "groups", rowId: level.rowId }
                : { kind: "rows" },
            )
          }
        />
        <Text
          weight="strong"
          numberOfLines={1}
          accessibilityRole="header"
          className="shrink text-normal"
        >
          {level.kind === "keys"
            ? `${row?.label} | ${group?.label}`
            : row?.label}
        </Text>
      </Pane>
    );

  const addKind = level.kind === "rows" ? "row" : "group";
  const footer = (
    <View>
      {adding && level.kind !== "keys" ? (
        <NameField
          placeholder={
            adding === "row"
              ? t("terminal.keys.keyLayoutEditor.rowName")
              : t("terminal.keys.keyLayoutEditor.groupName")
          }
          confirmLabel={t("terminal.keys.keyLayoutEditor.add")}
          onCancel={() => setAdding(null)}
          onSubmit={(value) => {
            onChange(
              adding === "row"
                ? addRow(layout, value)
                : addGroup(layout, row!.id, value),
            );
            setAdding(null);
          }}
        />
      ) : null}
      <View className="items-start gap-3 p-3">
        {level.kind === "keys" ? (
          <AddButton variant="normal" onPress={() => setPicking(true)}>
            {t("terminal.keys.keyLayoutEditor.addKey")}
          </AddButton>
        ) : !adding ? (
          <AddButton variant="normal" onPress={() => setAdding(addKind)}>
            {level.kind === "rows"
              ? t("terminal.keys.keyLayoutEditor.addRow")
              : t("terminal.keys.keyLayoutEditor.addGroup")}
          </AddButton>
        ) : null}
        {level.kind === "rows" ? (
          <>
            <Card className="self-stretch px-3">
              <ChoiceRow
                label={t("terminal.keys.keyLayoutEditor.tmuxPrefix")}
                value={layout.tmuxPrefix === " " ? "space" : layout.tmuxPrefix}
                options={PREFIXES}
                onChange={(v) =>
                  onChange({ ...layout, tmuxPrefix: v === "space" ? " " : v })
                }
                last
              />
            </Card>
            <Button variant="normal" onPress={onReset}>
              {resetLabel}
            </Button>
          </>
        ) : null}
      </View>
    </View>
  );

  const rename = (value: string) => {
    if (!renaming) return;
    onChange(
      renaming.kind === "row"
        ? updateRow(layout, renaming.id, (r) => ({ ...r, label: value }))
        : updateGroup(layout, row!.id, renaming.id, (g) => ({
            ...g,
            label: value,
          })),
    );
    setRenaming(null);
  };

  const renameField = (kind: "row" | "group", id: string) =>
    renaming?.kind === kind && renaming.id === id ? (
      <NameField
        initial={renaming.value}
        placeholder={t("terminal.keys.keyLayoutEditor.name")}
        confirmLabel={t("terminal.keys.keyLayoutEditor.rename")}
        onCancel={() => setRenaming(null)}
        onSubmit={rename}
      />
    ) : null;

  const rowItem = ({
    item,
    drag,
    isActive,
  }: RenderItemParams<KeyLayout["rows"][number]>) =>
    renameField("row", item.id) ?? (
      <ListRow
        selected={isActive}
        leading={<Grip drag={drag} />}
        title={item.label}
        meta={t("terminal.keys.keyLayoutEditor.keys", {
          value: item.groups.reduce((n, g) => n + g.keys.length, 0),
        })}
        menu={rowMenu("row", item.id, item.label)}
        onPress={() => setLevel({ kind: "groups", rowId: item.id })}
      />
    );

  const groupItem = ({
    item,
    drag,
    isActive,
  }: RenderItemParams<KeyLayout["rows"][number]["groups"][number]>) =>
    renameField("group", item.id) ?? (
      <ListRow
        selected={isActive}
        leading={<Grip drag={drag} />}
        title={item.label}
        meta={
          item.keys.map((k) => k.label).join("  ") ||
          t("terminal.keys.keyLayoutEditor.noKeys")
        }
        menu={rowMenu("group", item.id, item.label)}
        onPress={() =>
          row && setLevel({ kind: "keys", rowId: row.id, groupId: item.id })
        }
      />
    );

  const keyItem = ({
    item,
    drag,
    isActive,
    getIndex,
  }: RenderItemParams<KeyDef>) => (
    <ListRow
      selected={isActive}
      leading={<Grip drag={drag} />}
      title={
        <View pointerEvents="none">
          <KeyCap size="small" label={item.label} accessible={false} />
        </View>
      }
      badges={
        <Text className="shrink text-small text-fg-dim" numberOfLines={1}>
          {describeAction(item.action)}
        </Text>
      }
      menu={moveItems(getIndex() ?? 0, group?.keys.length ?? 0, moveKey)}
      end={
        <IconButton
          icon={TrashIcon}
          label={t("terminal.keys.keyLayoutEditor.remove3", {
            label: item.label,
          })}
          onPress={() =>
            row &&
            group &&
            onChange(
              updateGroup(layout, row.id, group.id, (g) => ({
                ...g,
                keys: g.keys.filter((_, i) => i !== getIndex()),
              })),
            )
          }
        />
      }
    />
  );

  const list =
    level.kind === "rows" ? (
      <DraggableFlatList
        data={layout.rows}
        keyExtractor={(r) => r.id}
        renderItem={rowItem}
        extraData={renaming}
        onDragEnd={({ from, to }) => moveRow(from, to)}
        ListFooterComponent={footer}
      />
    ) : level.kind === "groups" && row ? (
      <DraggableFlatList
        data={row.groups}
        keyExtractor={(g) => g.id}
        renderItem={groupItem}
        extraData={renaming}
        onDragEnd={({ from, to }) => moveGroup(from, to)}
        ListFooterComponent={footer}
      />
    ) : row && group ? (
      <DraggableFlatList
        data={group.keys}
        keyExtractor={(k, i) => `${k.id}-${i}`}
        renderItem={keyItem}
        onDragEnd={({ from, to }) => moveKey(from, to)}
        ListFooterComponent={footer}
      />
    ) : null;

  return (
    <View className="flex-1">
      {header}
      {list}
      <KeyPicker
        visible={picking}
        onClose={() => setPicking(false)}
        onPick={(key) => {
          if (row && group) onChange(addKey(layout, row.id, group.id, key));
        }}
      />
    </View>
  );
}

function KeyPicker({
  visible,
  onClose,
  onPick,
}: {
  visible: boolean;
  onClose: () => void;
  onPick: (key: KeyDef) => void;
}) {
  const [tab, setTab] = useState<"keys" | "custom">("keys");
  const [kind, setKind] = useState<CustomKind>("text");
  const [label, setLabel] = useState("");
  const [value, setValue] = useState("");
  const sections = useMemo(() => {
    const map = new Map<string, KeyDef[]>();
    for (const id of Object.keys(KEY_PALETTE)) {
      const key = paletteKey(id)!;
      const name = paletteSection(key);
      map.set(name, [...(map.get(name) ?? []), key]);
    }
    return [...map];
  }, []);
  const custom = customKey(label, kind, value);

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={t("terminal.keys.keyLayoutEditor.addKey")}
      scroll
    >
      <Tabs
        options={[
          { id: "keys", label: t("terminal.keys.keyLayoutEditor.keys2") },
          { id: "custom", label: t("terminal.keys.keyLayoutEditor.custom") },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === "keys" ? (
        <View className="gap-3 p-3">
          {sections.map(([name, keys]) => (
            <View key={name} className="gap-2">
              <Label>{name}</Label>
              <View className="flex-row flex-wrap gap-1">
                {keys.map((key) => (
                  <KeyCap
                    key={key.id}
                    size="large"
                    label={key.label}
                    spoken={t("terminal.keys.keyLayoutEditor.add2", {
                      label: key.label,
                    })}
                    onPress={() => onPick(key)}
                  />
                ))}
              </View>
            </View>
          ))}
        </View>
      ) : (
        <SheetBody>
          <Segmented<CustomKind>
            options={[
              {
                value: "text",
                label: t("terminal.keys.keyLayoutEditor.typeText"),
              },
              {
                value: "command",
                label: t("terminal.keys.keyLayoutEditor.runCommand"),
              },
              {
                value: "ctrl",
                label: t("terminal.keys.keyLayoutEditor.ctrlKey"),
              },
            ]}
            value={kind}
            onChange={setKind}
          />
          <Field label={t("terminal.keys.keyLayoutEditor.label")}>
            <Input
              value={label}
              onChangeText={setLabel}
              placeholder={t("terminal.keys.keyLayoutEditor.optional")}
            />
          </Field>
          <Field
            label={
              kind === "ctrl"
                ? t("terminal.keys.keyLayoutEditor.letter")
                : kind === "command"
                  ? t("terminal.keys.keyLayoutEditor.command")
                  : t("terminal.keys.keyLayoutEditor.text")
            }
          >
            <Input
              value={value}
              onChangeText={setValue}
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={kind === "ctrl" ? 1 : undefined}
              placeholder={
                kind === "ctrl" ? "c" : kind === "command" ? "htop" : "git "
              }
            />
          </Field>
          <AddButton
            disabled={!custom}
            onPress={() => {
              if (!custom) return;
              onPick(custom);
              setLabel("");
              setValue("");
              onClose();
            }}
          >
            {t("terminal.keys.keyLayoutEditor.addKey")}
          </AddButton>
        </SheetBody>
      )}
    </Sheet>
  );
}
