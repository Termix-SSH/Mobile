import { View } from "react-native";
import { SIZES } from "@/constants/tokens";
import { useKeyboard } from "@/contexts/KeyboardContext";
import { useSideLists } from "@/core/features";
import type { TerminalInputHandle } from "@/core/features/types";
import type { SSHHost } from "@/types";
import { Sheet, Tabs } from "@/ui";
import { keyboardOver, panelArea } from "@/utils/fold";
import { useWindowInfo } from "@/utils/window-class";
import { t } from "@/i18n";

/**
 * Snippets, history and other lists that type into a terminal, up from the
 * bottom. It closes once something was picked, so the terminal shows what it did.
 */
export function SideList({
  open,
  onOpen,
  onClose,
  terminalRef,
  host,
}: {
  /** The id of the list on show, null while closed. */
  open: string | null;
  onOpen: (id: string) => void;
  onClose: () => void;
  terminalRef: React.RefObject<TerminalInputHandle | null>;
  host?: SSHHost;
}) {
  const lists = useSideLists();
  const win = useWindowInfo();
  const { keyboardHeight } = useKeyboard();
  const list = lists.find((l) => l.id === open);
  const area = panelArea(win.fold, win.width, win.height, keyboardHeight);
  const free =
    area.height - keyboardOver(area, win.height, keyboardHeight) || 0;
  const Body = list?.component;
  return (
    <Sheet
      visible={!!list}
      onClose={onClose}
      title={lists.length > 1 ? t("sessions.sideList.title") : list?.label}
    >
      {list && Body ? (
        // One height, so it doesn't jump while a search narrows the list.
        <View
          style={{
            height: Math.min(area.height * 0.6, free * 0.85 - 2 * SIZES.touch),
          }}
        >
          {lists.length > 1 ? (
            <Tabs
              options={lists.map(({ id, label }) => ({ id, label }))}
              value={list.id}
              onChange={onOpen}
            />
          ) : null}
          <Body
            key={list.id}
            terminalRef={terminalRef}
            host={host}
            onDone={onClose}
          />
        </View>
      ) : null}
    </Sheet>
  );
}
