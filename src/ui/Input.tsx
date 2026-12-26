import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  type TextInputProps,
  View,
} from "react-native";
import { FONT_SIZES, hitSlopFor, SIZES, SPACE } from "@/constants/tokens";
import { useTheme, useThemeColor } from "@/contexts/ThemeContext";
import { EyeClosedIcon, EyeIcon, SearchIcon, XIcon } from "@/ui/icons";
import { t } from "@/i18n";
import { IconButton } from "./Button";
import { useFieldError, useFieldHelp, useFieldLabel } from "./Field";
import { fontStyle, MAX_FONT_SCALE, Text, wantsMono } from "./Text";

export type InputSize = "sm" | "default";

interface InputProps extends TextInputProps {
  className?: string;
  /** Optional leading element (e.g. a search icon). */
  leading?: React.ReactNode;
  /** Optional trailing element (e.g. a clear button). */
  trailing?: React.ReactNode;
  containerClassName?: string;
  /** "sm" is a control high, for bars where every pixel counts. */
  size?: InputSize;
}

// Android adds font ascent/descent padding inside text inputs, which pushes the
// text off centre. Turning it off and pinning a line height keeps it centred.
// iOS centres single line text itself, and a line height there makes each JS
// update replace the typed text, so it drops a few pixels and the cursor jumps.
const BASE_TEXT_STYLE = {
  paddingTop: 0,
  paddingBottom: 0,
  paddingLeft: 0,
  paddingRight: 0,
  ...Platform.select({ android: { includeFontPadding: false } }),
} as const;

const BOX: Record<InputSize, string> = {
  sm: "min-h-control px-2",
  default: "min-h-touch px-3",
};
const FONT_SIZE = FONT_SIZES.normal;
const LINE = 17;

/** The one look of everything you type or pick in: field color and a line. */
export function fieldBox(state: { focused?: boolean; error?: boolean }) {
  const line = state.error
    ? "border-error"
    : state.focused
      ? "border-focus"
      : "border-line";
  return `rounded-control border bg-field ${line}`;
}

/** Text fields, in the system font unless className asks for font-mono. */
export const Input = forwardRef<TextInput, InputProps>(function Input(
  {
    className,
    leading,
    trailing,
    containerClassName,
    style,
    multiline,
    size = "default",
    onFocus,
    onBlur,
    editable,
    autoFocus,
    ...props
  },
  ref,
) {
  const inner = useRef<TextInput>(null);
  useImperativeHandle(ref, () => inner.current as TextInput);
  // Android: a field in a sheet that focuses at mount gets the keyboard
  // before the dialog can take input, so wait for the sheet to slide up.
  useEffect(() => {
    if (!autoFocus || Platform.OS !== "android") return;
    const timer = setTimeout(() => inner.current?.focus(), 280);
    return () => clearTimeout(timer);
  }, [autoFocus]);
  const [focused, setFocused] = useState(false);
  const fieldLabel = useFieldLabel();
  const fieldError = useFieldError();
  const fieldHelp = useFieldHelp();
  const placeholderColor = useThemeColor()("fg-dim");
  const { isDark } = useTheme();
  const ownFamily = StyleSheet.flatten(style)?.fontFamily;

  // Padding sits on the container so leading/trailing icons are inset from the
  // border like the text is. Multiline grows with content, so it can't use a
  // fixed height.
  const layout = multiline
    ? "min-h-touch flex-row items-start gap-2 px-3 py-3"
    : `flex-row items-center gap-2 ${BOX[size]}`;

  return (
    <View
      className={`${layout} ${fieldBox({ focused, error: fieldError })} ${containerClassName ?? ""}`}
    >
      {leading ? <View className="shrink-0">{leading}</View> : null}
      <TextInput
        ref={inner}
        autoFocus={autoFocus && Platform.OS !== "android"}
        multiline={multiline}
        editable={editable}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        placeholderTextColor={placeholderColor}
        keyboardAppearance={isDark ? "dark" : "light"}
        accessibilityLabel={fieldLabel ?? undefined}
        accessibilityHint={fieldHelp}
        maxFontSizeMultiplier={MAX_FONT_SCALE}
        className={`flex-1 ${editable === false ? "text-fg-dim" : "text-fg"} ${className ?? ""}`}
        style={[
          BASE_TEXT_STYLE,
          ownFamily ? null : fontStyle(wantsMono(className)),
          multiline || Platform.OS === "android"
            ? { fontSize: FONT_SIZE, lineHeight: LINE }
            : { fontSize: FONT_SIZE },
          multiline
            ? { textAlignVertical: "top", minHeight: LINE + SPACE[2] }
            : { textAlignVertical: "center" },
          style,
        ]}
        {...props}
      />
      {trailing ? <View className="shrink-0">{trailing}</View> : null}
    </View>
  );
});

/** Hides what is typed, with an eye button to look at it. */
export const PasswordInput = forwardRef<
  TextInput,
  Omit<InputProps, "secureTextEntry" | "trailing">
>(function PasswordInput(props, ref) {
  const [shown, setShown] = useState(false);
  return (
    <Input
      ref={ref}
      autoCapitalize="none"
      autoCorrect={false}
      {...props}
      secureTextEntry={!shown}
      trailing={
        <IconButton
          small
          icon={shown ? EyeClosedIcon : EyeIcon}
          label={t(shown ? "ui.input.hidePassword" : "ui.input.showPassword")}
          onPress={() => setShown((s) => !s)}
        />
      }
    />
  );
});

/** Filters a list. The X clears it. */
export const SearchBox = forwardRef<
  TextInput,
  Omit<InputProps, "leading" | "trailing" | "value" | "onChangeText"> & {
    value: string;
    onChangeText: (value: string) => void;
  }
>(function SearchBox({ value, onChangeText, placeholder, ...props }, ref) {
  const color = useThemeColor();
  const hint = placeholder ?? t("ui.input.search");
  return (
    <Input
      ref={ref}
      accessibilityLabel={hint}
      autoCapitalize="none"
      autoCorrect={false}
      returnKeyType="search"
      {...props}
      value={value}
      onChangeText={onChangeText}
      placeholder={hint}
      leading={<SearchIcon color={color("fg-dim")} />}
      trailing={
        value ? (
          <IconButton
            small
            icon={XIcon}
            label={t("ui.input.clear")}
            onPress={() => onChangeText("")}
          />
        ) : null
      }
    />
  );
});

/** Looks like a search box and opens the real one somewhere else. */
export function SearchOpener({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  const color = useThemeColor();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={hitSlopFor(SIZES.toolRow)}
      className={`min-h-tool-row min-w-0 flex-1 flex-row items-center gap-2 px-3 active:bg-hover ${fieldBox({})}`}
    >
      <SearchIcon color={color("fg-dim")} />
      <Text numberOfLines={1} className="shrink text-normal text-fg-dim">
        {label}
      </Text>
    </Pressable>
  );
}
