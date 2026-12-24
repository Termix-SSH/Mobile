import { Pressable, ScrollView, View, type DimensionValue } from "react-native";
import { useThemeColor } from "@/contexts/ThemeContext";
import { ChevronDownIcon, ChevronRightIcon, ChevronUpIcon } from "@/ui/icons";
import { StatusDot } from "./Badge";
import { CARD_BOX, Rows } from "./Card";
import { ListRow } from "./ListRow";
import { PaddedBox } from "./row";
import { Text } from "./Text";

/** The rounded box around rows. Give it flex-1 when a FlatList is inside. */
export function List({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const fills = /(^|\s)flex-1(\s|$)/.test(className ?? "");
  return (
    <View className={`${CARD_BOX} ${className ?? ""}`}>
      {/* The box has no padding, whatever it is inside of. */}
      <PaddedBox.Provider value={null}>
        <Rows className={fills ? "flex-1" : undefined}>{children}</Rows>
      </PaddedBox.Provider>
    </View>
  );
}

/**
 * A heading between the rows of one list, like a folder or a day. With
 * `onToggle` it opens and closes what is under it.
 */
export function ListGroup({
  children,
  count,
  color: dot,
  open,
  onToggle,
  action,
}: {
  children: string;
  count?: number;
  /** A color of its own, like a folder's. */
  color?: string;
  open?: boolean;
  onToggle?: () => void;
  /** A small button at the right, for the whole group. */
  action?: React.ReactNode;
}) {
  const color = useThemeColor();
  const Chevron = open ? ChevronDownIcon : ChevronRightIcon;
  return (
    <View
      className={`flex-row items-center border-b border-line bg-group ${onToggle ? "min-h-touch" : "min-h-table-head"}`}
    >
      <Pressable
        disabled={!onToggle}
        onPress={onToggle}
        accessibilityRole={onToggle ? "button" : undefined}
        accessibilityState={onToggle ? { expanded: !!open } : undefined}
        accessible={!!onToggle}
        className={`min-w-0 flex-1 flex-row items-center gap-2 px-3 ${onToggle ? "min-h-touch active:bg-hover" : ""}`}
      >
        {onToggle ? <Chevron color={color("fg-dim")} /> : null}
        {dot ? <StatusDot tone="off" color={dot} /> : null}
        <Text
          weight="strong"
          numberOfLines={1}
          accessibilityRole={onToggle ? undefined : "header"}
          className="shrink text-small text-fg-dim"
        >
          {children}
        </Text>
        {count === undefined ? null : (
          <Text className="text-small text-fg-dim">{count}</Text>
        )}
      </Pressable>
      {action ? <View className="pr-3">{action}</View> : null}
    </View>
  );
}

export interface TableColumn<Row> {
  id: string;
  label: string;
  /** A share of the width, or a fixed one. */
  width?: DimensionValue;
  align?: "left" | "right";
  render: (row: Row) => React.ReactNode;
}

/**
 * The head of a table with rows of its own, for lists too long for Table.
 * Pressing a column sorts by it.
 */
export function TableHead<Id extends string>({
  columns,
  sort,
  onSort,
  inset,
}: {
  columns: { id: Id; label: string; width?: DimensionValue; sorts?: boolean }[];
  sort?: { by: Id; order: "asc" | "desc" };
  onSort?: (id: Id) => void;
  /** Room for the icon and the menu button of the rows. */
  inset?: { left: number; right: number };
}) {
  const color = useThemeColor();
  return (
    <View
      className="h-table-head flex-row items-center gap-3 border-b border-line bg-content px-3"
      style={
        inset
          ? { paddingLeft: inset.left, paddingRight: inset.right }
          : undefined
      }
    >
      {columns.map((c) => {
        const on = sort?.by === c.id;
        const Arrow = sort?.order === "desc" ? ChevronDownIcon : ChevronUpIcon;
        return (
          <Pressable
            key={c.id}
            disabled={!onSort || c.sorts === false}
            onPress={() => onSort?.(c.id)}
            hitSlop={{ top: 4, bottom: 10 }}
            accessibilityRole={c.sorts === false ? "text" : "button"}
            accessibilityLabel={c.label}
            accessibilityState={{ selected: on }}
            className="flex-row items-center gap-1"
            style={
              c.width === undefined
                ? { flex: 1, minWidth: 0 }
                : { width: c.width }
            }
          >
            <Text
              numberOfLines={1}
              className={`text-small ${on ? "text-fg" : "text-fg-dim"}`}
            >
              {c.label}
            </Text>
            {on ? <Arrow size={12} color={color("fg-dim")} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

/** Rows with columns under one head. Scrolls sideways when it must. */
export function Table<Row>({
  columns,
  rows,
  rowKey,
  onRowPress,
  selected,
  minWidth,
  label,
}: {
  columns: TableColumn<Row>[];
  rows: readonly Row[];
  rowKey: (row: Row) => string;
  onRowPress?: (row: Row) => void;
  selected?: string | null;
  /** Below this the table scrolls sideways. */
  minWidth?: number;
  /** What the table lists, for screen readers. */
  label: string;
}) {
  const cell = (column: TableColumn<Row>) => ({
    ...(column.width === undefined
      ? { flex: 1, minWidth: 0 }
      : { width: column.width }),
    alignItems:
      column.align === "right" ? ("flex-end" as const) : ("stretch" as const),
  });
  const body = (
    <View style={minWidth ? { minWidth, flexGrow: 1 } : undefined}>
      <View className="min-h-table-head flex-row items-center gap-3 border-b border-line px-3">
        {columns.map((c) => (
          <View key={c.id} style={cell(c)}>
            <Text numberOfLines={1} className="text-small text-fg-dim">
              {c.label}
            </Text>
          </View>
        ))}
      </View>
      {rows.map((row) => {
        const id = rowKey(row);
        const on = selected === id;
        return (
          <ListRow
            key={id}
            selected={on}
            onPress={onRowPress ? () => onRowPress(row) : undefined}
            className="pr-3"
            title={
              <View className="flex-1 flex-row items-center gap-3">
                {columns.map((c) => {
                  const value = c.render(row);
                  return (
                    <View key={c.id} style={cell(c)}>
                      {typeof value === "string" ||
                      typeof value === "number" ? (
                        <Text
                          numberOfLines={1}
                          className={`text-normal ${on ? "text-selected-fg" : "text-fg"}`}
                        >
                          {value}
                        </Text>
                      ) : (
                        value
                      )}
                    </View>
                  );
                })}
              </View>
            }
          />
        );
      })}
    </View>
  );
  return (
    <List>
      <View accessibilityLabel={label}>
        {minWidth ? (
          <ScrollView horizontal contentContainerStyle={{ flexGrow: 1 }}>
            {body}
          </ScrollView>
        ) : (
          body
        )}
      </View>
    </List>
  );
}
