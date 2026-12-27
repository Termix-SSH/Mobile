import { useEffect, useState } from "react";
import { View } from "react-native";
import { useTheme } from "@/contexts/ThemeContext";
import { ACCENT_SWATCHES, cleanAccent } from "@/constants/accent";
import {
  DEFAULT_THEME,
  THEMES,
  THEME_SWATCHES,
  type ThemeId,
} from "@/constants/theme";
import { THEME_LABELS } from "@/constants/theme-labels";
import {
  accountLabel,
  isServerAccount,
  useActiveAccount,
} from "@/core/accounts";
import { THEME_ACCENT } from "@/core/look/look-store";
import { DENSITIES, TEXT_SIZES, setUiPrefs, useUiPrefs } from "@/core/ui-prefs";
import {
  ChoiceChip,
  ChoiceRow,
  Input,
  SettingBlock,
  Swatch,
  ThemePreview,
} from "@/ui";
import { saveSetting } from "@/utils/save-setting";
import { savedLanguage, t } from "@/i18n";
import { languageOptions, switchLanguage } from "@/i18n/options";

/** "Same as <server>", when the linked server has a look to follow. */
function useSameAsServer(): string | null {
  const { look } = useTheme();
  const account = useActiveAccount();
  if (!look.server || !isServerAccount(account)) return null;
  return t("settings.controls.appearanceControls.sameAsServer", {
    server: accountLabel(account),
  });
}

/** A small window in the theme's own colors. */
function ThemeSwatch({ id }: { id: ThemeId }) {
  return (
    <ThemePreview
      themes={
        id === "system"
          ? [THEME_SWATCHES.light, THEME_SWATCHES.dark]
          : [THEME_SWATCHES[id]]
      }
    />
  );
}

export function ThemeControl() {
  const { look, setTheme } = useTheme();
  const sameAsServer = useSameAsServer();
  // Without a server to follow, no pick is the default theme.
  const picked = look.theme ?? (sameAsServer ? null : DEFAULT_THEME);
  return (
    <SettingBlock>
      <View className="flex-row flex-wrap gap-2">
        {sameAsServer ? (
          <ChoiceChip
            label={sameAsServer}
            selected={picked === null}
            onPress={() => setTheme(null)}
          />
        ) : null}
        {THEMES.map((id) => (
          <ChoiceChip
            key={id}
            label={THEME_LABELS[id]}
            selected={picked === id}
            onPress={() => setTheme(id)}
          >
            <ThemeSwatch id={id} />
          </ChoiceChip>
        ))}
      </View>
    </SettingBlock>
  );
}

export function AccentControl() {
  const { look, accent, setAccent } = useTheme();
  const sameAsServer = useSameAsServer();
  const [draft, setDraft] = useState(accent);
  const picked = look.accent ?? (sameAsServer ? null : THEME_ACCENT);

  // Follow swatch taps.
  useEffect(() => {
    setDraft(accent);
  }, [accent]);

  return (
    <SettingBlock label={t("settings.controls.appearanceControls.accentColor")}>
      <View className="flex-row flex-wrap gap-2">
        {sameAsServer ? (
          <ChoiceChip
            label={sameAsServer}
            selected={picked === null}
            onPress={() => setAccent(null)}
          />
        ) : null}
        <ChoiceChip
          label={t("settings.controls.appearanceControls.accentOfTheme")}
          selected={picked === THEME_ACCENT}
          onPress={() => setAccent(THEME_ACCENT)}
        />
      </View>
      <View className="flex-row flex-wrap gap-2">
        {ACCENT_SWATCHES.map((value) => (
          <Swatch
            key={value}
            label={value}
            color={value}
            selected={picked === value}
            onPress={() => setAccent(value)}
          />
        ))}
      </View>
      <Input
        value={draft}
        onChangeText={(v) => {
          setDraft(v);
          const color = cleanAccent(v.trim());
          if (color) setAccent(color);
        }}
        onBlur={() => {
          if (!cleanAccent(draft.trim())) setDraft(accent);
        }}
        autoCapitalize="none"
        accessibilityLabel={t(
          "settings.controls.appearanceControls.accentColor",
        )}
        placeholder={ACCENT_SWATCHES[0]}
      />
    </SettingBlock>
  );
}

export function TextSizeControl() {
  const { textSize } = useUiPrefs();
  return (
    <ChoiceRow
      label={t("settings.controls.appearanceControls.textSize")}
      description={t(
        "settings.controls.appearanceControls.sizeOfTextAcrossThe",
      )}
      value={textSize}
      options={TEXT_SIZES.map((s) => ({ value: s.id, label: s.label }))}
      onChange={(v) => saveSetting(setUiPrefs({ textSize: v }))}
    />
  );
}

export function DensityControl() {
  const { density } = useUiPrefs();
  return (
    <ChoiceRow
      label={t("settings.controls.appearanceControls.density")}
      description={t("settings.controls.appearanceControls.howTallListRowsAnd")}
      value={density}
      options={DENSITIES.map((d) => ({ value: d.id, label: d.label }))}
      onChange={(v) => saveSetting(setUiPrefs({ density: v }))}
    />
  );
}

export function LanguageControl() {
  const [choice, setChoice] = useState(savedLanguage);
  return (
    <ChoiceRow
      label={t("settings.language.label")}
      description={t("settings.language.description")}
      value={choice}
      options={languageOptions()}
      onChange={(v) => {
        setChoice(v);
        switchLanguage(v);
      }}
    />
  );
}
