import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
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
import { ChoiceRow, Input, Label, Text } from "@/ui";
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

function Choice({
  label,
  selected,
  onPress,
  children,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  children?: React.ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      className={`h-touch flex-row items-center gap-2 rounded-control border px-3 ${selected ? "border-accent bg-selected" : "border-line"}`}
    >
      {children}
      <Text
        className={`shrink text-normal ${selected ? "text-selected-fg" : "text-fg"}`}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/** A small window in the theme's own colors. */
function ThemeSwatch({ id }: { id: ThemeId }) {
  const parts =
    id === "system"
      ? [THEME_SWATCHES.light, THEME_SWATCHES.dark]
      : [THEME_SWATCHES[id]];
  return (
    <View className="h-5 w-8 flex-row overflow-hidden rounded-control border border-line">
      {parts.map((colors, i) => (
        <View
          key={i}
          style={{ backgroundColor: colors.background }}
          className="flex-1 flex-row items-end"
        >
          <View
            style={{ backgroundColor: colors.panel }}
            className="h-full w-1"
          />
          <View className="flex-1 gap-0.5 p-0.5">
            <View style={{ backgroundColor: colors.text, height: 2 }} />
            <View style={{ backgroundColor: colors.accent, height: 4 }} />
          </View>
        </View>
      ))}
    </View>
  );
}

export function ThemeControl() {
  const { look, setTheme } = useTheme();
  const sameAsServer = useSameAsServer();
  // Without a server to follow, no pick is the default theme.
  const picked = look.theme ?? (sameAsServer ? null : DEFAULT_THEME);
  return (
    <View className="gap-2 py-3">
      <Label>{t("settings.controls.appearanceControls.theme")}</Label>
      <View className="flex-row flex-wrap gap-2">
        {sameAsServer ? (
          <Choice
            label={sameAsServer}
            selected={picked === null}
            onPress={() => setTheme(null)}
          />
        ) : null}
        {THEMES.map((id) => (
          <Choice
            key={id}
            label={THEME_LABELS[id]}
            selected={picked === id}
            onPress={() => setTheme(id)}
          >
            <ThemeSwatch id={id} />
          </Choice>
        ))}
      </View>
    </View>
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
    <View className="gap-2 py-3">
      <Label>{t("settings.controls.appearanceControls.accentColor")}</Label>
      <View className="flex-row flex-wrap gap-2">
        {sameAsServer ? (
          <Choice
            label={sameAsServer}
            selected={picked === null}
            onPress={() => setAccent(null)}
          />
        ) : null}
        <Choice
          label={t("settings.controls.appearanceControls.accentOfTheme")}
          selected={picked === THEME_ACCENT}
          onPress={() => setAccent(THEME_ACCENT)}
        />
      </View>
      <View className="flex-row flex-wrap">
        {ACCENT_SWATCHES.map((value) => {
          const selected = picked === value;
          return (
            <Pressable
              key={value}
              onPress={() => setAccent(value)}
              accessibilityRole="button"
              accessibilityLabel={value}
              accessibilityState={{ selected }}
              className="h-touch w-touch items-center justify-center"
            >
              <View
                className={`rounded-pill border-2 p-0.5 ${selected ? "border-fg" : "border-transparent"}`}
              >
                <View
                  style={{ backgroundColor: value }}
                  className="h-6 w-6 rounded-pill"
                />
              </View>
            </Pressable>
          );
        })}
      </View>
      <View className="h-touch flex-row items-center gap-2 rounded-control border border-line bg-content px-3">
        <View
          style={{ backgroundColor: accent }}
          className="h-4 w-4 rounded-pill"
        />
        <Input
          containerClassName="flex-1 h-touch border-0 bg-transparent px-0"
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
        <Text className="text-small text-fg-dim">hex</Text>
      </View>
    </View>
  );
}

export function TextSizeControl() {
  const { textSize } = useUiPrefs();
  return (
    <View>
      <ChoiceRow
        label={t("settings.controls.appearanceControls.textSize")}
        description={t(
          "settings.controls.appearanceControls.sizeOfTextAcrossThe",
        )}
        value={textSize}
        options={TEXT_SIZES.map((s) => ({ value: s.id, label: s.label }))}
        onChange={(v) => void setUiPrefs({ textSize: v })}
        last
      />
    </View>
  );
}

export function DensityControl() {
  const { density } = useUiPrefs();
  return (
    <View>
      <ChoiceRow
        label={t("settings.controls.appearanceControls.density")}
        description={t(
          "settings.controls.appearanceControls.howTallListRowsAnd",
        )}
        value={density}
        options={DENSITIES.map((d) => ({ value: d.id, label: d.label }))}
        onChange={(v) => void setUiPrefs({ density: v })}
        last
      />
    </View>
  );
}

export function LanguageControl() {
  const [choice, setChoice] = useState(savedLanguage);
  return (
    <View>
      <ChoiceRow
        label={t("settings.language.label")}
        description={t("settings.language.description")}
        value={choice}
        options={languageOptions()}
        onChange={(v) => {
          setChoice(v);
          switchLanguage(v);
        }}
        last
      />
    </View>
  );
}
