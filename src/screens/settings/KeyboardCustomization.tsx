import { useState } from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { SettingsScreen } from "./SettingsScreen";
import {
  ChoiceRow,
  Pane,
  SectionCard,
  SettingRow,
  SettingsLinkRow,
  Switch,
  Tabs,
  Text,
} from "@/ui";
import { useBottomInset } from "@/ui/bottom-inset";
import { shortcutSections, shortcutSheet } from "@/core/shortcuts";
import { KeyLayoutEditor } from "@/features/terminal/keys/KeyLayoutEditor";
import {
  useKeyPrefs,
  type KeySize,
} from "@/features/terminal/keys/KeyPrefsContext";
import { saveSetting } from "@/utils/save-setting";
import { t } from "@/i18n";

const SIZES: { value: KeySize; label: string }[] = [
  { value: "small", label: t("settings.keyboardCustomization.small") },
  { value: "medium", label: t("settings.keyboardCustomization.medium") },
  { value: "large", label: t("settings.keyboardCustomization.large") },
];
const DELAYS = [150, 250, 400, 600].map((v) => ({
  value: String(v),
  label: t("settings.keyboardCustomization.ms", { v }),
}));
const INTERVALS = [50, 75, 100, 150].map((v) => ({
  value: String(v),
  label: t("settings.keyboardCustomization.ms", { v }),
}));

/** The key rows every terminal uses, unless a host has its own. */
export default function KeyboardCustomization() {
  const router = useRouter();
  const bottom = useBottomInset();
  const { layout, setLayout, resetLayout, settings, updateSettings } =
    useKeyPrefs();
  const [tab, setTab] = useState<"layout" | "settings">("layout");

  return (
    <SettingsScreen
      title={t("settings.keyboardCustomization.keyboard")}
      subtitle={t("settings.keyboardCustomization.keyRowsAboveTheKeyboard")}
      onBack={() => router.back()}
      keyboardAvoiding
    >
      <Tabs
        options={[
          { id: "layout", label: t("settings.keyboardCustomization.rows") },
          { id: "settings", label: t("settings.keyboardCustomization.keys") },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === "layout" ? (
        <View className="flex-1" style={{ paddingBottom: bottom }}>
          <Pane edge="bottom" className="px-3 py-2">
            <Text className="text-small text-fg-dim">
              {t("settings.keyboardCustomization.aHostCanHaveIts")}
            </Text>
          </Pane>
          <KeyLayoutEditor
            layout={layout}
            onChange={(next) => saveSetting(setLayout(next))}
            onReset={() => saveSetting(resetLayout())}
          />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{ paddingBottom: bottom }}
          contentContainerClassName="gap-3 p-3"
        >
          <SectionCard title={t("settings.keyboardCustomization.keys")}>
            <ChoiceRow
              label={t("settings.keyboardCustomization.keySize")}
              value={settings.keySize}
              options={SIZES}
              onChange={(keySize) => saveSetting(updateSettings({ keySize }))}
            />
            <SettingRow
              label={t("settings.keyboardCustomization.vibrateOnKeyPress")}
            >
              <Switch
                checked={settings.hapticFeedback}
                onChange={(hapticFeedback) =>
                  saveSetting(updateSettings({ hapticFeedback }))
                }
                accessibilityLabel={t(
                  "settings.keyboardCustomization.vibrateOnKeyPress",
                )}
              />
            </SettingRow>
            <ChoiceRow
              label={t("settings.keyboardCustomization.repeatAfter")}
              description={t("settings.keyboardCustomization.howLongToHoldAn")}
              value={String(settings.keyRepeatInitialDelay)}
              options={DELAYS}
              onChange={(v) =>
                saveSetting(
                  updateSettings({ keyRepeatInitialDelay: Number(v) }),
                )
              }
            />
            <ChoiceRow
              label={t("settings.keyboardCustomization.repeatEvery")}
              value={String(settings.keyRepeatInterval)}
              options={INTERVALS}
              onChange={(v) =>
                saveSetting(updateSettings({ keyRepeatInterval: Number(v) }))
              }
            />
          </SectionCard>
          <SectionCard
            title={t("settings.keyboardCustomization.hardwareKeyboard")}
          >
            <SettingsLinkRow
              label={t("settings.keyboardCustomization.allShortcuts")}
              value={t("settings.keyboardCustomization.show")}
              onPress={shortcutSheet.open}
            />
            {shortcutSections()
              .flatMap((section) => section.rows)
              .map((row) => (
                <SettingRow key={row.label} label={row.label}>
                  <Text className="text-small text-fg-dim">{row.keys}</Text>
                </SettingRow>
              ))}
          </SectionCard>
        </ScrollView>
      )}
    </SettingsScreen>
  );
}
