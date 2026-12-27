import { useState, useRef, useEffect, useCallback } from "react";
import * as Haptics from "expo-haptics";
import type { KeySize } from "./KeyPrefsContext";
import {
  DEFAULT_KEY_REPEAT_INTERVAL,
  DEFAULT_KEY_REPEAT_INITIAL_DELAY,
  useKeyRepeat,
} from "@/constants/keyboard-repeat-config";
import { KeyCap } from "@/ui";
import { t } from "@/i18n";

interface KeyButtonProps {
  label: string;
  onPress: () => void;
  isActive?: boolean;
  /** A locked sticky modifier, drawn with a bar under the label. */
  isLocked?: boolean;
  isModifier?: boolean;
  /** More keys behind a long press. */
  hasMore?: boolean;
  keySize?: KeySize;
  hapticFeedback?: boolean;
  onLongPress?: () => void;
  keyRepeatEnabled?: boolean;
  keyRepeatInterval?: number;
  keyRepeatInitialDelay?: number;
}

export default function KeyButton({
  label,
  onPress,
  isActive = false,
  isLocked = false,
  isModifier = false,
  hasMore = false,
  keySize = "medium",
  hapticFeedback = false,
  onLongPress,
  keyRepeatEnabled = false,
  keyRepeatInterval = DEFAULT_KEY_REPEAT_INTERVAL,
  keyRepeatInitialDelay = DEFAULT_KEY_REPEAT_INITIAL_DELAY,
}: KeyButtonProps) {
  const [isPressed, setIsPressed] = useState(false);
  const onPressRef = useRef(onPress);
  const hapticFeedbackRef = useRef(hapticFeedback);

  useEffect(() => {
    onPressRef.current = onPress;
  }, [onPress]);

  useEffect(() => {
    hapticFeedbackRef.current = hapticFeedback;
  }, [hapticFeedback]);

  const handlePress = useCallback(() => {
    if (hapticFeedbackRef.current) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    onPressRef.current();
  }, []);

  const handlePressIn = useCallback(() => {
    setIsPressed(true);
    if (keyRepeatEnabled) handlePress();
  }, [handlePress, keyRepeatEnabled]);

  useKeyRepeat(
    isPressed,
    keyRepeatEnabled,
    handlePress,
    keyRepeatInterval,
    keyRepeatInitialDelay,
  );

  const handlePressOut = useCallback(() => {
    setIsPressed(false);
  }, []);

  const handleLongPress = () => {
    if (hapticFeedbackRef.current) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
    if (onLongPress) {
      onLongPress();
    }
  };

  return (
    <KeyCap
      label={label}
      size={keySize}
      active={isModifier ? isActive : undefined}
      locked={isLocked}
      more={hasMore}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      onPress={keyRepeatEnabled ? undefined : handlePress}
      onLongPress={onLongPress ? handleLongPress : undefined}
      delayLongPress={500}
      accessibilityHint={
        isLocked ? t("terminal.keys.keyButton.locked") : undefined
      }
    />
  );
}
