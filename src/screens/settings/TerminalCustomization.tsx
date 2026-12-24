import { useState } from "react";
import { Platform, ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import {
  UnfoldIcon,
  BellIcon,
  HistoryIcon,
  LinkIcon,
  PaintbrushIcon,
  RowsIcon,
  CursorIcon,
  TypographyIcon,
} from "@/ui/icons";
import { useTerminalCustomization } from "@/contexts/TerminalCustomizationContext";
import { systemFontFamily } from "@/constants/fonts";
import { MOBILE_DEFAULT_TERMINAL_CONFIG } from "@/constants/terminal-config";
import { TERMINAL_THEMES } from "@/constants/terminal-themes";
import {
  BELL_STYLES,
  CURSOR_STYLES,
  MAX_FONT_SIZE,
  MIN_FONT_SIZE,
  TERMINAL_FONTS,
  resolveTerminalColors,
  terminalFont,
} from "@/features/terminal/settings";
import { toast } from "@/utils/toast";
import {
  Button,
  CardGrid,
  ChoiceChip,
  Input,
  ListRow,
  SectionCard,
  SettingBlock,
  SettingRow,
  Sheet,
  SheetBody,
  Switch,
  TerminalPreview,
  TerminalThemeTile,
  Text,
} from "@/ui";
import { useBottomInset } from "@/ui/bottom-inset";
import { useTheme } from "@/contexts/ThemeContext";
import type { TerminalConfig } from "@/types";
import { CustomThemeSheet } from "./terminal/CustomThemeSheet";
import { SettingsScreen } from "./SettingsScreen";
import { SPACE } from "@/constants/tokens";
import { deviceWord } from "@/utils/device-word";
import { t } from "@/i18n";

const TEXT_STEPS = [12, 14, 16, 18, 20, 24];
const LINE_HEIGHTS = [
  { label: t("settings.terminalCustomization.compact"), value: 1 },
  { label: t("settings.terminalCustomization.default"), value: 1.1 },
  { label: t("settings.terminalCustomization.relaxed"), value: 1.25 },
  { label: t("settings.terminalCustomization.spacious"), value: 1.5 },
];
const LETTER_SPACINGS = [
  { label: t("settings.terminalCustomization.none"), value: 0 },
  { label: "1", value: 1 },
  { label: "2", value: 2 },
];
const SCROLLBACKS = [1000, 5000, 10000, 50000];

// Termix Default first, then the named themes. Custom has its own tile.
const THEME_IDS = Object.keys(TERMINAL_THEMES).filter((id) => id !== "custom");

function Choices<T extends string | number>({
  label,
  hint,
  options,
  value,
  onPick,
}: {
  label?: string;
  hint?: string;
  options: readonly { label: string; value: T }[];
  value: T | undefined;
  onPick: (value: T) => void;
}) {
  return (
    <SettingBlock label={label} hint={hint}>
      <View className="flex-row flex-wrap gap-2">
        {options.map((option) => (
          <ChoiceChip
            key={String(option.value)}
            label={option.label}
            selected={option.value === value}
            onPress={() => onPick(option.value)}
          />
        ))}
      </View>
    </SettingBlock>
  );
}

export default function TerminalCustomization() {
  const router = useRouter();
  const bottom = useBottomInset();
  const { appTheme } = useTheme();
  const { config, updateConfig, resetConfig } = useTerminalCustomization();
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [customFontSize, setCustomFontSize] = useState("");
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [showThemeEditor, setShowThemeEditor] = useState(false);

  const current = { ...MOBILE_DEFAULT_TERMINAL_CONFIG, ...config };
  const theme = current.theme ?? "termix";
  const fontFamily = terminalFont(current.fontFamily);
  const colors = resolveTerminalColors(
    theme,
    appTheme,
    current.customThemeColors,
  );

  const save = (updates: Partial<TerminalConfig>) => {
    updateConfig(updates).catch(() =>
      toast.error(t("settings.terminalCustomization.couldNotSave")),
    );
  };

  const handleCustomFontSize = () => {
    const size = Number(customFontSize);
    if (
      !Number.isFinite(size) ||
      size < MIN_FONT_SIZE ||
      size > MAX_FONT_SIZE
    ) {
      toast.error(
        t("settings.terminalCustomization.pickASizeFromTo", {
          MIN_FONT_SIZE,
          MAX_FONT_SIZE,
        }),
      );
      return;
    }
    save({ fontSize: size });
    setShowCustomInput(false);
    setCustomFontSize("");
  };

  const handleReset = async () => {
    setShowResetConfirm(false);
    try {
      await resetConfig();
      toast.success(t("settings.terminalCustomization.terminalSettingsReset"));
    } catch {
      toast.error(t("settings.terminalCustomization.couldNotSave"));
    }
  };

  return (
    <SettingsScreen
      title={t("settings.terminalCustomization.terminal")}
      onBack={() => router.back()}
    >
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: bottom }}
        contentContainerClassName="gap-3 p-3"
      >
        <TerminalPreview
          colors={colors}
          fontFamily={fontFamily}
          fontSize={current.fontSize ?? 14}
        />
        <Text className="text-small text-fg-dim">
          {t("settings.terminalCustomization.aHostCanSetIts")}
        </Text>

        <SectionCard
          title={t("settings.terminalCustomization.theme")}
          icon={PaintbrushIcon}
          bodyClassName="p-3"
        >
          <CardGrid minWidth={SPACE[6] * 4}>
            {[...THEME_IDS, "custom"].map((id) => {
              const name =
                id === "termix"
                  ? t("settings.terminalCustomization.followsAppTheme")
                  : (TERMINAL_THEMES[id]?.name ?? id);
              return (
                <TerminalThemeTile
                  key={id}
                  colors={resolveTerminalColors(
                    id,
                    appTheme,
                    current.customThemeColors,
                  )}
                  label={name}
                  caption={
                    id === "custom"
                      ? t("settings.terminalCustomization.custom")
                      : name
                  }
                  selected={id === theme}
                  onPress={() =>
                    id === "custom"
                      ? setShowThemeEditor(true)
                      : save({ theme: id })
                  }
                />
              );
            })}
          </CardGrid>
        </SectionCard>

        <SectionCard
          title={t("settings.terminalCustomization.font")}
          icon={TypographyIcon}
        >
          {TERMINAL_FONTS.map((option) => (
            <ListRow
              key={option.value}
              title={option.label}
              selected={fontFamily === option.value}
              meta={
                <Text
                  className="text-small text-fg-dim"
                  style={{ fontFamily: systemFontFamily(option.value) }}
                >
                  {"ls -la -> != >= 0O 1lI"}
                </Text>
              }
              onPress={() => save({ fontFamily: option.value })}
            />
          ))}
        </SectionCard>

        <SectionCard
          title={t("settings.terminalCustomization.sizeAndSpacing")}
          icon={UnfoldIcon}
          hint={t("settings.terminalCustomization.pinchTheTerminalToChange", {
            deviceWord,
          })}
        >
          <Choices
            label={t("settings.terminalCustomization.fontSize")}
            options={[
              ...TEXT_STEPS.map((s) => ({ label: String(s), value: s })),
              {
                label: TEXT_STEPS.includes(current.fontSize ?? 14)
                  ? t("settings.terminalCustomization.custom")
                  : t("settings.terminalCustomization.custom2", {
                      fontSize: current.fontSize,
                    }),
                value: -1,
              },
            ]}
            value={
              TEXT_STEPS.includes(current.fontSize ?? 14)
                ? current.fontSize
                : -1
            }
            onPick={(value) =>
              value === -1
                ? setShowCustomInput(true)
                : save({ fontSize: value })
            }
          />
          <Choices
            label={t("settings.terminalCustomization.lineHeight")}
            options={LINE_HEIGHTS}
            value={current.lineHeight}
            onPick={(value) => save({ lineHeight: value })}
          />
          <Choices
            label={t("settings.terminalCustomization.letterSpacing")}
            options={LETTER_SPACINGS}
            value={current.letterSpacing}
            onPick={(value) => save({ letterSpacing: value })}
          />
          <SettingRow label={t("settings.terminalCustomization.ligatures")}>
            <Switch
              checked={current.ligatures ?? true}
              onChange={(v) => save({ ligatures: v })}
              accessibilityLabel={t("settings.terminalCustomization.ligatures")}
            />
          </SettingRow>
        </SectionCard>

        <SectionCard
          title={t("settings.terminalCustomization.cursor")}
          icon={CursorIcon}
        >
          <Choices
            options={CURSOR_STYLES}
            value={current.cursorStyle}
            onPick={(value) => save({ cursorStyle: value })}
          />
          <SettingRow label={t("settings.terminalCustomization.blink")}>
            <Switch
              checked={current.cursorBlink ?? true}
              onChange={(v) => save({ cursorBlink: v })}
              accessibilityLabel={t("settings.terminalCustomization.blink")}
            />
          </SettingRow>
        </SectionCard>

        <SectionCard
          title={t("settings.terminalCustomization.bell")}
          icon={BellIcon}
        >
          <Choices
            options={BELL_STYLES}
            value={current.bellStyle}
            onPick={(value) => save({ bellStyle: value })}
          />
          <SettingRow
            label={t("settings.terminalCustomization.vibrate")}
            description={t("settings.terminalCustomization.onTheBellAndWhen")}
          >
            <Switch
              checked={current.haptics ?? true}
              onChange={(v) => save({ haptics: v })}
              accessibilityLabel={t("settings.terminalCustomization.vibrate")}
            />
          </SettingRow>
        </SectionCard>

        <SectionCard
          title={t("settings.terminalCustomization.scrollback")}
          icon={RowsIcon}
        >
          <Choices
            hint={t("settings.terminalCustomization.linesKeptAboveTheScreen")}
            options={SCROLLBACKS.map((n) => ({
              label: n.toLocaleString(),
              value: n,
            }))}
            value={current.scrollback}
            onPick={(value) => save({ scrollback: value })}
          />
        </SectionCard>

        <SectionCard
          icon={LinkIcon}
          title={t("settings.terminalCustomization.linksAndKeys")}
        >
          <SettingRow
            label={t("settings.terminalCustomization.askBeforeOpeningLinks")}
          >
            <Switch
              checked={current.linkClickBehavior !== "direct"}
              onChange={(v) =>
                save({ linkClickBehavior: v ? "confirm" : "direct" })
              }
              accessibilityLabel={t(
                "settings.terminalCustomization.askBeforeOpeningLinks",
              )}
            />
          </SettingRow>
          <SettingRow
            label={t("settings.terminalCustomization.doubleTapSendsTab")}
            description={t(
              "settings.terminalCustomization.longPressStillSelectsText",
            )}
          >
            <Switch
              checked={current.doubleTapTab ?? false}
              onChange={(v) => save({ doubleTapTab: v })}
              accessibilityLabel={t(
                "settings.terminalCustomization.doubleTapSendsTab",
              )}
            />
          </SettingRow>
          {Platform.OS === "ios" ? (
            <SettingRow
              label={t("settings.terminalCustomization.optionSendsAlt")}
              description={t(
                "settings.terminalCustomization.onAHardwareKeyboardOff",
              )}
            >
              <Switch
                checked={current.optionAsMeta ?? false}
                onChange={(v) => save({ optionAsMeta: v })}
                accessibilityLabel={t(
                  "settings.terminalCustomization.optionSendsAlt",
                )}
              />
            </SettingRow>
          ) : null}
        </SectionCard>

        <SectionCard
          icon={HistoryIcon}
          title={t("settings.terminalCustomization.history")}
        >
          <SettingRow
            label={t("settings.terminalCustomization.suggestCommands")}
            description={t(
              "settings.terminalCustomization.showsPastCommandsThatStart",
            )}
          >
            <Switch
              checked={current.commandSuggestions ?? false}
              onChange={(v) => save({ commandSuggestions: v })}
              accessibilityLabel={t(
                "settings.terminalCustomization.suggestCommands",
              )}
            />
          </SettingRow>
        </SectionCard>

        <Button variant="danger" onPress={() => setShowResetConfirm(true)}>
          {t("settings.terminalCustomization.resetToDefault")}
        </Button>
      </ScrollView>

      <CustomThemeSheet
        visible={showThemeEditor}
        initial={current.customThemeColors ?? colors}
        fontFamily={fontFamily}
        onClose={() => setShowThemeEditor(false)}
        onSave={(customThemeColors) => {
          save({ theme: "custom", customThemeColors });
          setShowThemeEditor(false);
        }}
      />

      <Sheet
        scroll
        visible={showCustomInput}
        onClose={() => {
          setShowCustomInput(false);
          setCustomFontSize("");
        }}
        title={t("settings.terminalCustomization.fontSize")}
        description={t("settings.terminalCustomization.aSizeFromTo", {
          MIN_FONT_SIZE,
          MAX_FONT_SIZE,
        })}
        footer={
          <Button onPress={handleCustomFontSize}>
            {t("settings.terminalCustomization.apply")}
          </Button>
        }
      >
        <SheetBody>
          <Input
            value={customFontSize}
            onChangeText={setCustomFontSize}
            placeholder="15"
            keyboardType="number-pad"
            autoFocus
          />
        </SheetBody>
      </Sheet>

      <Sheet
        visible={showResetConfirm}
        onClose={() => setShowResetConfirm(false)}
        title={t("settings.terminalCustomization.resetTerminalSettings")}
        description={t(
          "settings.terminalCustomization.themeFontSizeCursorBell",
        )}
        footer={
          <Button variant="danger" onPress={handleReset}>
            {t("settings.terminalCustomization.reset")}
          </Button>
        }
      />
    </SettingsScreen>
  );
}
