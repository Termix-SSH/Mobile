import { useMemo, useState } from "react";
import DraggableFlatList, {
  type DraggableFlatListProps,
} from "react-native-draggable-flatlist";

/**
 * DraggableFlatList with new rows after every drop. The library keeps a row's
 * drag offset until that row is laid out again, so a row that did not move
 * stays shifted and covers its neighbor.
 */
export function DragList<T>({
  data,
  keyExtractor,
  renderItem,
  onDragEnd,
  containerStyle,
  ...props
}: Omit<
  DraggableFlatListProps<T>,
  "data" | "keyExtractor" | "renderItem" | "onDragEnd"
> & {
  data: T[];
  keyExtractor: (item: T, index: number) => string;
  renderItem: DraggableFlatListProps<T>["renderItem"];
  onDragEnd?: DraggableFlatListProps<T>["onDragEnd"];
}) {
  const [drops, setDrops] = useState(0);
  // The count sits in the row, not in keyExtractor, so the library sees the
  // change and resets its own drag state too.
  const rows = useMemo(
    () =>
      data.map((item, i) => ({
        key: `${drops}:${keyExtractor(item, i)}`,
        item,
      })),
    [data, drops, keyExtractor],
  );
  return (
    <DraggableFlatList
      {...(props as object)}
      // Without a height the list grows past the screen and its scroll springs
      // back.
      containerStyle={[{ flex: 1 }, containerStyle]}
      data={rows}
      keyExtractor={(row) => row.key}
      renderItem={(params) => renderItem({ ...params, item: params.item.item })}
      onDragEnd={(result) => {
        setDrops((n) => n + 1);
        onDragEnd?.({ ...result, data: result.data.map((row) => row.item) });
      }}
    />
  );
}
