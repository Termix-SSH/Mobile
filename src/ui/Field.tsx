import { createContext, useContext, useEffect, useMemo } from "react";
import { AccessibilityInfo, Platform, View } from "react-native";
import { AlertIcon } from "@/ui/icons";
import { useThemeColor } from "@/contexts/ThemeContext";
import { useWindowInfo } from "@/utils/window-class";
import { Text } from "./Text";

const FieldInfo = createContext<{
  label: string | null;
  error: boolean;
  help?: string;
}>({ label: null, error: false });

/** The label of the FormRow around a control, for its screen reader name. */
export function useFieldLabel(): string | null {
  return useContext(FieldInfo).label;
}

/** Whether the FormRow around a control shows an error. */
export function useFieldError(): boolean {
  return useContext(FieldInfo).error;
}

/** The error or hint under a control, read after its name. */
export function useFieldHelp(): string | undefined {
  return useContext(FieldInfo).help;
}

/** A short line in the error color, under the thing it is about. */
export function ErrorLine({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const color = useThemeColor();
  // Live regions are Android only.
  useEffect(() => {
    if (Platform.OS === "ios" && typeof children === "string")
      AccessibilityInfo.announceForAccessibility(children);
  }, [children]);
  return (
    <View className={`flex-row items-start gap-1 ${className ?? ""}`}>
      <AlertIcon color={color("error")} />
      <Text
        className="min-w-0 shrink text-small text-error"
        accessibilityLiveRegion="polite"
      >
        {children}
      </Text>
    </View>
  );
}

interface FormRowProps {
  label: string;
  /** One line under the control. */
  hint?: React.ReactNode;
  error?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

/**
 * One setting in a form: the label above its control on phones and beside it
 * on wide tablets, with a hint or an error under the control.
 */
export function FormRow({
  label,
  hint,
  error,
  children,
  className,
  stacked,
}: FormRowProps & {
  /** Keeps the label above, for narrow forms like the ones in a sheet. */
  stacked?: boolean;
}) {
  const wide = useWindowInfo().windowClass === "expanded" && !stacked;
  const failed = !!error;
  const text = error || hint;
  const help = typeof text === "string" ? text : undefined;
  const info = useMemo(
    () => ({ label, error: failed, help }),
    [label, failed, help],
  );
  return (
    <View className={`${wide ? "flex-row gap-3" : "gap-1"} ${className ?? ""}`}>
      <View
        className={
          wide ? "min-h-touch w-form-label justify-center self-start" : ""
        }
      >
        <Text className={`text-normal ${wide ? "text-fg-dim" : "text-fg"}`}>
          {label}
        </Text>
      </View>
      <View
        className={wide ? "min-w-0 max-w-form-width flex-1 gap-1" : "gap-1"}
      >
        <FieldInfo.Provider value={info}>{children}</FieldInfo.Provider>
        {error ? (
          <ErrorLine>{error}</ErrorLine>
        ) : typeof hint === "string" ? (
          <Text className="text-small text-fg-dim">{hint}</Text>
        ) : (
          (hint ?? null)
        )}
      </View>
    </View>
  );
}

/** A FormRow whose label always sits above, so it fits beside another one. */
export function Field(props: FormRowProps) {
  return <FormRow {...props} stacked />;
}

/** Fields side by side; each child gets an equal share unless it sets flex. */
export function FieldRow({ children }: { children: React.ReactNode }) {
  return <View className="flex-row gap-2">{children}</View>;
}

/** Digits only, for port and number inputs. */
export function digits(value: string): string {
  return value.replace(/\D/g, "");
}
