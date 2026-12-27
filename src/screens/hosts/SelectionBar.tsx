import {
  FileMovedIcon,
  ListUnorderedIcon,
  PinIcon,
  PinSlashIcon,
  TerminalIcon,
  TrashIcon,
  XIcon,
  type IconComponent,
} from "@/ui/icons";
import { IconButton, Pane, Text } from "@/ui";
import { t as tr } from "@/i18n";

/** The bar for what to do with the selected hosts. */
export function SelectionBar({
  count,
  onPin,
  onUnpin,
  onMove,
  onNest,
  onOpen,
  onDelete,
  onCancel,
}: {
  count: number;
  onPin: () => void;
  onUnpin: () => void;
  onMove: () => void;
  onNest: () => void;
  onOpen: () => void;
  onDelete: () => void;
  onCancel: () => void;
}) {
  const disabled = count === 0;
  const actions: [string, IconComponent, () => void, boolean?][] = [
    [tr("hosts.openTerminals"), TerminalIcon, onOpen],
    [tr("hosts.pin"), PinIcon, onPin],
    [tr("hosts.unpin"), PinSlashIcon, onUnpin],
    [tr("hosts.moveToFolder"), FileMovedIcon, onMove],
    [tr("hosts.moveUnderAHost"), ListUnorderedIcon, onNest],
    [tr("hosts.delete2"), TrashIcon, onDelete, true],
  ];
  return (
    <Pane
      tone="frame"
      edge="top"
      className="flex-row flex-wrap items-center px-1 py-1"
    >
      <IconButton
        icon={XIcon}
        label={tr("hosts.stopSelecting")}
        onPress={onCancel}
      />
      <Text weight="strong" className="flex-1 text-normal" numberOfLines={1}>
        {tr("hosts.selected", { count })}
      </Text>
      {actions.map(([label, icon, onPress, danger]) => (
        <IconButton
          key={label}
          icon={icon}
          label={label}
          variant={danger ? "danger" : "ghost"}
          disabled={disabled}
          onPress={onPress}
        />
      ))}
    </Pane>
  );
}
