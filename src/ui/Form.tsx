import { useEffect } from "react";
import {
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  View,
} from "react-native";
import { useWindowInfo } from "@/utils/window-class";
import { useBottomInset } from "./bottom-inset";
import { ActionRow, Pane } from "./Pane";
import { Text } from "./Text";

/** Buttons under form rows, lined up with the controls. */
export function FormActions({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const wide = useWindowInfo().windowClass === "expanded";
  return (
    <View className={`flex-row gap-3 ${className ?? ""}`}>
      {wide ? <View className="w-form-label shrink-0" /> : null}
      <View className="min-w-0 max-w-form-width flex-1 flex-row flex-wrap items-center gap-2">
        {children}
      </View>
    </View>
  );
}

/**
 * The row on top of a form page: the main button first, then the others, a
 * status line, and Delete and Cancel at the right. On a phone the title, with
 * Delete and Cancel beside it, and the status get lines of their own.
 */
export function FormHeader({
  title,
  actions,
  status,
  end,
}: {
  /** What the form edits. */
  title?: string;
  actions?: React.ReactNode;
  /** A short line, like a test result or an error count. */
  status?: React.ReactNode;
  end?: React.ReactNode;
}) {
  const wide = useWindowInfo().isWide;
  const name = title ? (
    <Text
      weight="strong"
      numberOfLines={1}
      accessibilityRole="header"
      className="shrink text-large"
    >
      {title}
    </Text>
  ) : null;
  const line = status ? (
    <View className="shrink">
      {typeof status === "string" ? (
        <Text className="text-normal text-fg-dim">{status}</Text>
      ) : (
        status
      )}
    </View>
  ) : null;
  return (
    <View>
      {!wide && (name || end) ? (
        <Pane
          tone="frame"
          edge="bottom"
          className="min-h-touch flex-row items-center gap-2 px-3 py-1"
        >
          <View className="min-w-0 flex-1">{name}</View>
          {end}
        </Pane>
      ) : null}
      <ActionRow end={wide ? end : undefined}>
        {wide ? name : null}
        {actions}
        {wide ? line : null}
      </ActionRow>
      {line && !wide ? (
        <Pane edge="bottom" className="flex-row items-center gap-2 px-3 py-2">
          {line}
        </Pane>
      ) : null}
    </View>
  );
}

/** A form that fills its screen: the header row, then its cards, scrolling. */
export function FormPage({
  onCancel,
  children,
  ...header
}: React.ComponentProps<typeof FormHeader> & {
  /** Also what the Android back button does. */
  onCancel?: () => void;
  children: React.ReactNode;
}) {
  const bottom = useBottomInset();
  useEffect(() => {
    if (!onCancel) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      onCancel();
      return true;
    });
    return () => sub.remove();
  }, [onCancel]);
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={{ flex: 1 }}
    >
      <FormHeader {...header} />
      <ScrollView
        className="flex-1 bg-content"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: bottom }}
      >
        <View className="gap-3 p-3">{children}</View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
