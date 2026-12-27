import { Pressable, View } from "react-native";
import { ArrowLeftIcon, PasskeyFillIcon } from "@/ui/icons";
import { useThemeColor } from "@/contexts/ThemeContext";
import { Text } from "./Text";
import { t } from "@/i18n";

export const PIN_LENGTH = 4;

const KEY =
  "items-center justify-center rounded-control border border-line bg-hover active:bg-selected";
const KEY_SIZE = { width: 64, height: 64 };

/**
 * Dots and a number pad. It has no text input, so the system keyboard never
 * opens over it. The caller owns the value.
 */
export function PinPad({
  value,
  onChange,
  error,
  disabled,
  onBiometric,
  length = PIN_LENGTH,
}: {
  value: string;
  onChange: (next: string) => void;
  error?: boolean;
  disabled?: boolean;
  /** Shows a fingerprint key when set. */
  onBiometric?: () => void;
  length?: number;
}) {
  const color = useThemeColor();
  const press = (d: string) => {
    if (!disabled && value.length < length) onChange(value + d);
  };
  return (
    <View className="items-center">
      <View className="mb-6 flex-row gap-3">
        {Array.from({ length }, (_, i) => (
          <View
            key={i}
            className={`h-3 w-3 rounded-pill border ${
              error
                ? "border-error bg-error"
                : i < value.length
                  ? "border-accent bg-accent"
                  : "border-line"
            }`}
          />
        ))}
      </View>
      <View className="gap-3">
        {[
          ["1", "2", "3"],
          ["4", "5", "6"],
          ["7", "8", "9"],
        ].map((row, ri) => (
          <View key={ri} className="flex-row gap-3">
            {row.map((d) => (
              <Key key={d} label={d} onPress={() => press(d)} />
            ))}
          </View>
        ))}
        <View className="flex-row gap-3">
          <Pressable
            onPress={onBiometric}
            disabled={!onBiometric}
            accessibilityRole="button"
            accessibilityLabel={t("ui.pinPad.useBiometrics")}
            accessibilityElementsHidden={!onBiometric}
            importantForAccessibility={
              onBiometric ? "auto" : "no-hide-descendants"
            }
            className="items-center justify-center"
            style={KEY_SIZE}
          >
            {onBiometric ? (
              <PasskeyFillIcon size={24} color={color("fg-dim")} />
            ) : null}
          </Pressable>
          <Key label="0" onPress={() => press("0")} />
          <Pressable
            onPress={() => onChange(value.slice(0, -1))}
            accessibilityRole="button"
            accessibilityLabel={t("ui.pinPad.delete")}
            className={KEY}
            style={KEY_SIZE}
          >
            <ArrowLeftIcon size={20} color={color("fg")} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

function Key({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="keyboardkey"
      accessibilityLabel={label}
      className={KEY}
      style={KEY_SIZE}
    >
      <Text className="text-title">{label}</Text>
    </Pressable>
  );
}
