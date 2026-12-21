import { useState } from "react";
import { OptionsSheet, type SelectOption } from "./Select";
import { SettingsLinkRow } from "./SettingsLinkRow";

/** A setting row that shows the current choice and opens a sheet to pick another. */
export function ChoiceRow<T extends string>({
  label,
  description,
  value,
  options,
  onChange,
  last,
}: {
  label: string;
  description?: string;
  value: T;
  options: readonly SelectOption<T>[];
  onChange: (value: T) => void;
  last?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value)?.label ?? value;
  return (
    <>
      <SettingsLinkRow
        label={label}
        description={description}
        value={current}
        accessibilityLabel={`${label}: ${current}`}
        last={last}
        onPress={() => setOpen(true)}
      />
      <OptionsSheet
        open={open}
        onClose={() => setOpen(false)}
        title={label}
        options={options}
        value={value}
        onChange={onChange}
      />
    </>
  );
}
