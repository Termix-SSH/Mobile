import { View } from "react-native";
import { SectionCard, SettingRow, Sheet, SheetBody, Text } from "@/ui";
import {
  shortcutSections,
  shortcutSheet,
  useShortcutSheetOpen,
} from "@/core/shortcuts";
import { t } from "@/i18n";

/** Every keyboard shortcut in one list. Opens with Cmd / or from Settings. */
export function ShortcutSheet() {
  const visible = useShortcutSheetOpen();
  return (
    <Sheet
      visible={visible}
      onClose={shortcutSheet.close}
      title={t("shortcuts.shortcutSheet.keyboardShortcuts")}
      scroll
    >
      <SheetBody>
        <View className="gap-3">
          {shortcutSections().map((section) => (
            <SectionCard key={section.title} title={section.title}>
              {section.rows.map((row) => (
                <SettingRow key={row.label} label={row.label}>
                  <Text className="text-small text-fg-dim">{row.keys}</Text>
                </SettingRow>
              ))}
            </SectionCard>
          ))}
        </View>
      </SheetBody>
    </Sheet>
  );
}
