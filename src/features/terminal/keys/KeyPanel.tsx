import { ScrollView, View } from "react-native";
import { Label, Text } from "@/ui";
import { SPACE } from "@/constants/tokens";
import type { TerminalInputHandle } from "@/core/features/types";
import type { SSHHost } from "@/types";
import { useKeyPrefs } from "./KeyPrefsContext";
import { KeyView } from "./KeyView";
import { useKeyLayout } from "./useKeyLayout";
import { useKeyPad } from "./useKeyPad";
import { t } from "@/i18n";

/** Every row of the layout at once, in the keys panel. */
export default function KeyPanel({
  terminalRef,
  host,
  onCommand,
}: {
  terminalRef: React.RefObject<TerminalInputHandle | null>;
  host?: SSHHost | null;
  onCommand?: (id: string) => void;
}) {
  const { settings } = useKeyPrefs();
  const { layout } = useKeyLayout(host);
  const pad = useKeyPad(terminalRef, {
    tmuxPrefix: layout.tmuxPrefix,
    backspaceMode: host?.terminalConfig?.backspaceMode,
    onCommand,
  });

  return (
    <ScrollView
      className="flex-1"
      contentContainerStyle={{ padding: SPACE[3], gap: SPACE[3] }}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {layout.rows.map((row) => (
        <View key={row.id} className="gap-3">
          {row.groups.map((group) => (
            <View key={group.id} className="gap-1">
              <Label className="text-small">
                {group.label ? `${row.label} | ${group.label}` : row.label}
              </Label>
              <View className="flex-row flex-wrap gap-1">
                {group.keys.map((key, i) => (
                  <KeyView
                    key={`${key.id}-${i}`}
                    def={key}
                    mods={pad.mods}
                    settings={settings}
                    onPress={pad.press}
                  />
                ))}
              </View>
            </View>
          ))}
        </View>
      ))}
      <Text className="text-center text-small text-fg-dim">
        {t("terminal.keys.keyPanel.changeKeysInSettingsKeyboard")}
      </Text>
    </ScrollView>
  );
}
