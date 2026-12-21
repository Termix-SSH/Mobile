import { ScrollView, View, type DimensionValue } from "react-native";
import { CARD_BOX, Rows } from "./Card";
import { ListRow } from "./ListRow";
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
      <Rows className={fills ? "flex-1" : undefined}>{children}</Rows>
    </View>
  );
}

/** A heading between the rows of one list, like a folder or a day. */
export function ListGroup({
  children,
  count,
}: {
  children: string;
  count?: number;
}) {
  return (
    <View className="min-h-table-head flex-row items-center gap-2 border-b border-line bg-group px-3">
      <Text
        weight="strong"
        accessibilityRole="header"
        className="shrink text-small text-fg-dim"
      >
        {children}
      </Text>
      {count === undefined ? null : (
        <Text className="text-small text-fg-dim">{count}</Text>
      )}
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
