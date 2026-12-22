import { Button, Pane, ToolRow, useBottomInset } from "@/ui";
import KeyPanel from "../keys/KeyPanel";
import { useSideLists } from "@/core/features";
import type { SessionKeyPanelProps } from "@/core/features/types";
import type { IconComponent } from "@/ui/icons";

/**
 * Every key at once, in place of the keyboard, with the lists that type into
 * the terminal on top. It is as tall as the key row and the keyboard together,
 * so the tab bar stays put.
 */
export default function BottomToolbar({
  terminalRef,
  isVisible,
  keyboardHeight,
  host,
  onCommand,
  barHeight = 0,
}: SessionKeyPanelProps) {
  const bottomInset = useBottomInset();
  const lists = useSideLists();
  if (!isVisible) return null;
  return (
    <Pane
      edge="top"
      style={{
        height: barHeight + keyboardHeight,
        paddingBottom: bottomInset,
      }}
    >
      {lists.length ? (
        <ToolRow>
          {lists.map((list) => {
            const Icon = list.icon as IconComponent;
            return (
              <Button
                key={list.id}
                variant="ghost"
                focusable={false}
                icon={<Icon />}
                onPress={() => onCommand?.(`panel.${list.id}`)}
              >
                {list.label}
              </Button>
            );
          })}
        </ToolRow>
      ) : null}
      <KeyPanel terminalRef={terminalRef} host={host} onCommand={onCommand} />
    </Pane>
  );
}
