import { Fragment, useEffect, useState } from "react";
import { Pressable, ScrollView } from "react-native";
import { UnfoldIcon } from "@/ui/icons";
import { Pane, Sheet, SheetRow, Text, ToolDivider } from "@/ui";
import { SIZES, SPACE } from "@/constants/tokens";
import { useThemeColor } from "@/contexts/ThemeContext";
import { useWindowInfo } from "@/utils/window-class";
import type { TerminalInputHandle } from "@/core/features/types";
import type { SSHHost } from "@/types";
import { useKeyPrefs } from "./KeyPrefsContext";
import { KeyView } from "./KeyView";
import { compactKeySize } from "./compact";
import { useKeyLayout } from "./useKeyLayout";
import { useKeyPad } from "./useKeyPad";
import { t } from "@/i18n";

/**
 * The key row above the keyboard. Shows one row of the layout at a time;
 * the button on the left goes to the next row, long press picks one.
 */
export default function KeyRowBar({
  terminalRef,
  host,
  isVisible,
  isKeyboardIntentionallyHidden = false,
  bottomInset = 0,
  onCommand,
}: {
  terminalRef: React.RefObject<TerminalInputHandle | null>;
  host?: SSHHost | null;
  isVisible: boolean;
  isKeyboardIntentionallyHidden?: boolean;
  bottomInset?: number;
  onCommand?: (id: string) => void;
}) {
  const color = useThemeColor();
  const { isShort } = useWindowInfo();
  const { settings } = useKeyPrefs();
  const { layout } = useKeyLayout(host);
  const [rowIndex, setRowIndex] = useState(0);
  const [picking, setPicking] = useState(false);
  const pad = useKeyPad(terminalRef, {
    tmuxPrefix: layout.tmuxPrefix,
    backspaceMode: host?.terminalConfig?.backspaceMode,
    onCommand,
  });

  useEffect(() => {
    if (rowIndex >= layout.rows.length) setRowIndex(0);
  }, [layout.rows.length, rowIndex]);

  if (!isVisible || layout.rows.length === 0) return null;
  const row = layout.rows[Math.min(rowIndex, layout.rows.length - 1)];
  const multi = layout.rows.length > 1;

  return (
    <Pane
      edge="top"
      className="flex-1 flex-row items-stretch overflow-hidden"
      style={{
        paddingBottom: isKeyboardIntentionallyHidden ? bottomInset : 0,
      }}
    >
      {multi ? (
        <Pane edge="right" style={{ width: SIZES.touch + SPACE[1] }}>
          <Pressable
            onPress={() => setRowIndex((i) => (i + 1) % layout.rows.length)}
            onLongPress={() => setPicking(true)}
            focusable={false}
            accessibilityRole="button"
            accessibilityLabel={t("terminal.keys.keyRowBar.keyRow", {
              label: row.label,
            })}
            accessibilityHint={t("terminal.keys.keyRowBar.tapForTheNextRow")}
            className="flex-1 items-center justify-center"
          >
            <UnfoldIcon size={14} color={color("fg-dim")} />
            <Text className="text-small text-fg-dim" numberOfLines={1}>
              {row.label}
            </Text>
          </Pressable>
        </Pane>
      ) : null}
      {/* Only sideways: a fixed height and no vertical bounce. */}
      <ScrollView
        horizontal
        style={{ flex: 1 }}
        showsHorizontalScrollIndicator={false}
        alwaysBounceVertical={false}
        directionalLockEnabled
        overScrollMode="never"
        contentContainerStyle={{
          paddingHorizontal: SPACE[2],
          alignItems: "center",
          gap: SPACE[1],
        }}
        keyboardShouldPersistTaps="handled"
      >
        {row.groups.map((group, gi) => (
          <Fragment key={group.id}>
            {gi > 0 ? <ToolDivider /> : null}
            {group.keys.map((key, ki) => (
              <KeyView
                key={`${key.id}-${ki}`}
                def={key}
                mods={pad.mods}
                settings={
                  isShort
                    ? {
                        ...settings,
                        keySize: compactKeySize(settings.keySize, true),
                      }
                    : settings
                }
                onPress={pad.press}
              />
            ))}
          </Fragment>
        ))}
      </ScrollView>
      <Sheet
        visible={picking}
        onClose={() => setPicking(false)}
        title={t("terminal.keys.keyRowBar.keyRows")}
      >
        {layout.rows.map((r, i) => (
          <SheetRow
            key={r.id}
            label={r.label}
            selected={i === rowIndex}
            onPress={() => {
              setRowIndex(i);
              setPicking(false);
            }}
          />
        ))}
      </Sheet>
    </Pane>
  );
}
