import { useRef, useState } from "react";
import { View } from "react-native";
import { Button, Popover, type PopoverAnchor } from "@/ui";
import { isRepeatingKey } from "@/constants/keyboard-repeat-config";
import type { StickyModifierState } from "@/core/features/types";
import KeyButton from "./KeyButton";
import type { KeySettings } from "./KeyPrefsContext";
import type { KeyDef, ModifierName } from "./model";

/**
 * One key. A modifier shows its sticky state; a key with variants opens
 * them above itself on long press.
 */
export function KeyView({
  def,
  mods,
  settings,
  onPress,
}: {
  def: KeyDef;
  mods: Record<ModifierName, StickyModifierState>;
  settings: KeySettings;
  onPress: (key: KeyDef) => void;
}) {
  const ref = useRef<View>(null);
  const [anchor, setAnchor] = useState<PopoverAnchor | null>(null);
  const modifier = def.action.type === "modifier" ? def.action.name : null;
  const state = modifier ? mods[modifier] : "inactive";
  const variants = def.variants ?? [];
  const repeats = def.action.type === "key" && isRepeatingKey(def.id);

  const openVariants = () => {
    ref.current?.measureInWindow((x, y, width) => setAnchor({ x, y, width }));
  };

  return (
    <View ref={ref} collapsable={false}>
      <KeyButton
        label={def.label}
        onPress={() => onPress(def)}
        onLongPress={variants.length && !repeats ? openVariants : undefined}
        isModifier={!!modifier}
        hasMore={variants.length > 0}
        isActive={state !== "inactive"}
        isLocked={state === "locked"}
        keySize={settings.keySize}
        hapticFeedback={settings.hapticFeedback}
        keyRepeatEnabled={repeats}
        keyRepeatInterval={settings.keyRepeatInterval}
        keyRepeatInitialDelay={settings.keyRepeatInitialDelay}
      />
      <Popover anchor={anchor} onClose={() => setAnchor(null)}>
        {variants.map((v) => (
          <Button
            key={v.id}
            variant="ghost"
            className="min-w-touch"
            accessibilityLabel={v.label}
            onPress={() => {
              setAnchor(null);
              onPress(v);
            }}
          >
            {v.label}
          </Button>
        ))}
      </Popover>
    </View>
  );
}
