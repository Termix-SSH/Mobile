import { Fragment, useState, type ReactNode } from "react";
import { t } from "@/i18n";
import { SheetRow } from "./Sheet";

/** Enough for most lists, and quick to draw. */
const STEP = 100;

/**
 * The rows of a list in a sheet or form, 100 at a time, so one with thousands
 * of hosts opens right away.
 */
export function LongRows<T extends { id: string | number }>({
  items,
  children,
}: {
  items: T[];
  children: (item: T) => ReactNode;
}) {
  const [shown, setShown] = useState(STEP);
  const left = items.length - shown;
  return (
    <>
      {items.slice(0, shown).map((item) => (
        <Fragment key={item.id}>{children(item)}</Fragment>
      ))}
      {left > 0 ? (
        <SheetRow
          label={t("ui.longRows.more", { count: left })}
          onPress={() => setShown((n) => n + STEP)}
        />
      ) : null}
    </>
  );
}
