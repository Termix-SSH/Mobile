import { useState } from "react";
import { Pressable, View } from "react-native";
import { ChevronDownIcon, ChevronRightIcon } from "@/ui/icons";
import { useThemeColor } from "@/contexts/ThemeContext";
import { t } from "@/i18n";
import { PaddedBox } from "./row";
import { Text } from "./Text";

/**
 * Settings few people change, in their own block on the content color: a
 * heading you tap to open, then its rows.
 */
export function AccordionSection({
  label,
  icon,
  defaultOpen = false,
  open: controlledOpen,
  onToggle,
  children,
  containerClassName,
}: {
  label: string;
  icon?: React.ReactNode;
  defaultOpen?: boolean;
  open?: boolean;
  onToggle?: () => void;
  children: React.ReactNode;
  containerClassName?: string;
}) {
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const open = controlledOpen ?? internalOpen;
  const color = useThemeColor();
  const Chevron = open ? ChevronDownIcon : ChevronRightIcon;

  return (
    <View
      className={`overflow-hidden rounded-card border border-line bg-content ${containerClassName ?? ""}`}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => {
          if (controlledOpen === undefined) setInternalOpen(!open);
          onToggle?.();
        }}
        className="min-h-touch flex-row items-center gap-2 px-3 active:bg-hover"
      >
        <Chevron color={color("fg-dim")} />
        {icon ? <View className="shrink-0">{icon}</View> : null}
        <Text weight="strong" className="min-w-0 flex-1 text-normal">
          {label}
        </Text>
      </Pressable>
      {open ? (
        <View className="gap-3 border-t border-line p-3">
          <PaddedBox.Provider value>{children}</PaddedBox.Provider>
        </View>
      ) : null}
    </View>
  );
}

/** An AccordionSection named Advanced. */
export function AdvancedBlock({
  label,
  ...props
}: Omit<React.ComponentProps<typeof AccordionSection>, "label"> & {
  label?: string;
}) {
  return (
    <AccordionSection label={label ?? t("ui.advanced.title")} {...props} />
  );
}
