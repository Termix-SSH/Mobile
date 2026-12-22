import { cloneElement, isValidElement, useState } from "react";
import { Pressable, type PressableProps, View } from "react-native";
import { PlusIcon, type IconComponent } from "@/ui/icons";
import { Spinner, useDelayedBusy } from "./Spinner";
import { Text } from "./Text";
import { useReduceMotion } from "./motion";
import { useThemeColor } from "@/contexts/ThemeContext";
import { hitSlopFor, SIZES as TOKENS } from "@/constants/tokens";

type Look = "primary" | "normal" | "danger" | "ghost" | "link";

/** One look for the main button, normal for the rest. The others are old names. */
export type ButtonVariant =
  Look | "default" | "outline" | "secondary" | "muted" | "destructive";

const OLD_NAMES: Record<string, Look> = {
  default: "primary",
  outline: "normal",
  secondary: "normal",
  muted: "normal",
  destructive: "danger",
};

type IconSize = "icon" | "icon-field" | "icon-sm";
export type ButtonSize = "xs" | "sm" | "default" | "lg" | IconSize;

interface BaseButtonProps extends Omit<PressableProps, "children"> {
  variant?: ButtonVariant;
  /** Off while true. The button keeps its size, a spinner comes after 300 ms. */
  loading?: boolean;
  /** Looks held while the thing it turns on is on. */
  active?: boolean;
  className?: string;
  textClassName?: string;
  children?: React.ReactNode;
  icon?: React.ReactNode;
}

// An icon button has no text, so a screen reader needs its label.
type ButtonProps = BaseButtonProps &
  (
    | { size: IconSize; accessibilityLabel: string }
    | { size?: Exclude<ButtonSize, IconSize> }
  );

// A minimum height, so large system text grows the button instead of clipping.
const SIZES: Record<ButtonSize, { box: string; height: number }> = {
  xs: { box: "min-h-control px-2", height: TOKENS.control },
  sm: { box: "min-h-control px-3", height: TOKENS.control },
  default: { box: "min-h-touch px-3", height: TOKENS.touch },
  lg: { box: "min-h-touch px-4", height: TOKENS.touch },
  icon: { box: "h-touch w-touch", height: TOKENS.touch },
  "icon-sm": { box: "h-control w-control", height: TOKENS.control },
  "icon-field": { box: "h-touch w-touch", height: TOKENS.touch },
};

/** How much of the text shows on a main button that is off. */
export const FADED = 0.6;

type State = { box: string; text: string; icon: string };

const LOOKS: Record<Look, { rest: State; held: State }> = {
  primary: {
    rest: {
      box: "border-line bg-primary",
      text: "text-primary-fg",
      icon: "primary-fg",
    },
    held: {
      box: "border-line bg-selected",
      text: "text-selected-fg",
      icon: "selected-fg",
    },
  },
  normal: {
    rest: { box: "border-line bg-hover", text: "text-fg", icon: "fg" },
    held: {
      box: "border-line bg-primary",
      text: "text-primary-fg",
      icon: "primary-fg",
    },
  },
  danger: {
    rest: { box: "border-line bg-content", text: "text-error", icon: "error" },
    held: {
      box: "border-error bg-error",
      text: "text-content",
      icon: "content",
    },
  },
  ghost: {
    rest: { box: "border-transparent", text: "text-fg-dim", icon: "fg-dim" },
    held: { box: "border-transparent bg-hover", text: "text-fg", icon: "fg" },
  },
  link: {
    rest: { box: "border-transparent", text: "text-link", icon: "link" },
    held: { box: "border-transparent", text: "text-link", icon: "link" },
  },
};

export function Button({
  variant = "primary",
  size = "default",
  loading = false,
  active,
  disabled,
  className,
  textClassName,
  children,
  icon,
  hitSlop,
  onPressIn,
  onPressOut,
  onHoverIn,
  onHoverOut,
  ...props
}: ButtonProps) {
  const color = useThemeColor();
  const [held, setHeld] = useState(false);
  const still = useReduceMotion();
  const spins = useDelayedBusy(loading) && !still;
  const isDisabled = !!disabled || loading;
  const look = OLD_NAMES[variant] ?? (variant as Look);
  const state = LOOKS[look][(held || active) && !isDisabled ? "held" : "rest"];
  const { box, height } = SIZES[size];
  // Dim text can vanish on the solid main button, so its own text fades.
  const fades = isDisabled && look === "primary";
  const iconColor = color(isDisabled && !fades ? "fg-dim" : state.icon);
  // Icons with no color of their own follow the button text, never black.
  const iconNode =
    isValidElement<{ color?: string }>(icon) &&
    (icon.props.color == null || isDisabled)
      ? cloneElement(icon, { color: iconColor })
      : icon;
  // Hidden, not gone, so the button keeps its size under the spinner.
  const content = spins
    ? { opacity: 0 }
    : fades
      ? { opacity: FADED }
      : undefined;

  return (
    <Pressable
      disabled={isDisabled}
      hitSlop={hitSlop ?? hitSlopFor(height)}
      accessibilityRole="button"
      accessibilityState={{
        disabled: isDisabled,
        busy: loading,
        selected: active,
      }}
      onPressIn={(e) => {
        setHeld(true);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        setHeld(false);
        onPressOut?.(e);
      }}
      onHoverIn={(e) => {
        setHeld(true);
        onHoverIn?.(e);
      }}
      onHoverOut={(e) => {
        setHeld(false);
        onHoverOut?.(e);
      }}
      className={`flex-row items-center justify-center gap-1 rounded-control border ${box} ${state.box} ${className ?? ""}`}
      {...props}
    >
      {iconNode ? (
        <View className="shrink-0" style={content}>
          {iconNode}
        </View>
      ) : null}
      {typeof children === "string" ? (
        <Text
          weight={look === "primary" ? "strong" : "normal"}
          className={`shrink text-center text-normal ${isDisabled && !fades ? "text-fg-dim" : state.text} ${textClassName ?? ""}`}
          style={content}
        >
          {children}
        </Text>
      ) : isDisabled && children ? (
        <View
          className="flex-row items-center gap-1"
          style={{ opacity: spins ? 0 : 0.5 }}
        >
          {children}
        </View>
      ) : (
        children
      )}
      {spins ? (
        <View
          pointerEvents="none"
          className="absolute inset-0 items-center justify-center"
        >
          <Spinner color={iconColor} />
        </View>
      ) : null}
    </Pressable>
  );
}

/** An icon with a name for screen readers. Ghost by default, `small` in rows. */
export function IconButton({
  icon: Icon,
  label,
  small,
  iconSize = TOKENS.icon,
  variant = "ghost",
  className,
  ...props
}: Omit<
  BaseButtonProps,
  "icon" | "children" | "accessibilityLabel" | "textClassName"
> & {
  icon: IconComponent;
  label: string;
  /** Control height, for rows and fields. A finger still gets 44. */
  small?: boolean;
  iconSize?: number;
}) {
  return (
    <Button
      {...props}
      size={small ? "icon-sm" : "icon"}
      variant={variant}
      accessibilityLabel={label}
      className={className}
      icon={<Icon size={iconSize} />}
    />
  );
}

/**
 * The one way to add something: text with a plus in an action row, only the
 * plus with `iconOnly` in a tight header.
 */
export function AddButton({
  children,
  iconOnly,
  variant = "primary",
  ...props
}: Omit<BaseButtonProps, "icon" | "children"> & {
  /** What it adds, like "Add host". */
  children: string;
  iconOnly?: boolean;
}) {
  if (iconOnly)
    return (
      <IconButton
        {...props}
        icon={PlusIcon}
        label={children}
        variant={variant === "primary" ? "ghost" : variant}
      />
    );
  return (
    <Button {...props} variant={variant} icon={<PlusIcon />}>
      {children}
    </Button>
  );
}
