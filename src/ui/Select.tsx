import { useState } from "react";
import { Pressable } from "react-native";
import { ChevronDownIcon } from "@/ui/icons";
import { useThemeColor } from "@/contexts/ThemeContext";
import { t } from "@/i18n";
import { EmptyState } from "./EmptyState";
import { useFieldError, useFieldLabel } from "./Field";
import { fieldBox, SearchBox } from "./Input";
import { Sheet, SheetBody, SheetRow } from "./Sheet";
import { Text } from "./Text";

/** More choices than this get a search box. */
export const SEARCH_ABOVE = 8;

export interface SelectOption<T extends string> {
  value: T;
  label: string;
  description?: string;
  icon?: React.ReactNode;
  disabled?: boolean;
}

/** The choices of a Select or a ChoiceRow, in a sheet. */
export function OptionsSheet<T extends string>({
  open,
  onClose,
  title,
  options,
  value,
  onChange,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  options: readonly SelectOption<T>[];
  value: T | null;
  onChange: (value: T) => void;
}) {
  const [query, setQuery] = useState("");
  const search = query.trim().toLowerCase();
  const shown = search
    ? options.filter((o) =>
        `${o.label} ${o.description ?? ""}`.toLowerCase().includes(search),
      )
    : options;
  const close = () => {
    setQuery("");
    onClose();
  };
  return (
    <Sheet
      visible={open}
      onClose={close}
      title={title}
      scroll
      toolbar={
        options.length > SEARCH_ABOVE ? (
          <SearchBox value={query} onChangeText={setQuery} />
        ) : undefined
      }
    >
      {shown.map((o) => (
        <SheetRow
          key={o.value}
          icon={o.icon}
          label={o.label}
          description={o.description}
          selected={o.value === value}
          disabled={o.disabled}
          onPress={() => {
            close();
            onChange(o.value);
          }}
        />
      ))}
      {shown.length === 0 ? (
        <SheetBody>
          <EmptyState title={t("ui.select.noMatches")} />
        </SheetBody>
      ) : null}
    </Sheet>
  );
}

/** The field of a Select, for a choice that is made somewhere else. */
export function PickField({
  value,
  placeholder,
  icon,
  open = false,
  disabled,
  title,
  onPress,
  className,
}: {
  /** What is picked now. */
  value?: string;
  placeholder?: string;
  icon?: React.ReactNode;
  open?: boolean;
  disabled?: boolean;
  /** Names the field. Defaults to the FormRow's label. */
  title?: string;
  onPress: () => void;
  className?: string;
}) {
  const color = useThemeColor();
  const label = useFieldLabel();
  const error = useFieldError();
  const text = value ?? placeholder ?? t("ui.select.choose");
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      accessibilityRole="combobox"
      accessibilityLabel={`${title ?? label ?? t("ui.select.choose")}: ${text}`}
      accessibilityState={{ expanded: open, disabled: !!disabled }}
      className={`min-h-touch flex-row items-center gap-2 px-3 ${fieldBox({ focused: open, error })} ${className ?? ""}`}
    >
      {icon ?? null}
      <Text
        numberOfLines={1}
        className={`min-w-0 flex-1 text-normal ${value !== undefined && !disabled ? "text-fg" : "text-fg-dim"}`}
      >
        {text}
      </Text>
      <ChevronDownIcon color={color("fg-dim")} />
    </Pressable>
  );
}

/** Picks one of many. The choices open in a sheet. */
export function Select<T extends string>({
  options,
  value,
  onChange,
  title,
  placeholder,
  disabled,
  className,
}: {
  options: readonly SelectOption<T>[];
  value: T | null;
  onChange: (value: T) => void;
  /** Names the field and its sheet. Defaults to the FormRow's label. */
  title?: string;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const label = useFieldLabel();
  const name = title ?? label ?? t("ui.select.choose");
  const current = options.find((o) => o.value === value);
  return (
    <>
      <PickField
        value={current?.label}
        placeholder={placeholder}
        icon={current?.icon}
        open={open}
        disabled={disabled}
        title={name}
        onPress={() => setOpen(true)}
        className={className}
      />
      <OptionsSheet
        open={open}
        onClose={() => setOpen(false)}
        title={name}
        options={options}
        value={value}
        onChange={onChange}
      />
    </>
  );
}
