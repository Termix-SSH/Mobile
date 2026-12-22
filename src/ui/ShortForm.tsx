import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { SPACE } from "@/constants/tokens";
import { useSideInsets, useTopInset, useBottomInset } from "./bottom-inset";
import { Text } from "./Text";

/**
 * One narrow column in the middle of the screen, for signing in, the first run
 * and the lock screen. `header` stays on top of it and takes the top inset.
 */
export function ShortForm({
  icon,
  title,
  hint,
  header,
  children,
}: {
  /** A mark over the title. */
  icon?: React.ReactNode;
  title?: string;
  /** One or two quiet lines under the title. */
  hint?: React.ReactNode;
  header?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const top = useTopInset();
  const side = useSideInsets();
  const bottom = useBottomInset();
  return (
    <View
      className={`flex-1 ${header ? "bg-frame" : "bg-content"}`}
      style={{
        paddingTop: top,
        paddingLeft: side.left,
        paddingRight: side.right,
      }}
    >
      {header}
      <KeyboardAvoidingView
        className="flex-1 bg-content"
        // Edge to edge Android no longer resizes for the keyboard.
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          className="flex-1"
          contentContainerStyle={{
            flexGrow: 1,
            justifyContent: "center",
            alignItems: "center",
            padding: SPACE[4],
            paddingBottom: bottom + SPACE[4],
          }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={
            Platform.OS === "ios" ? "interactive" : "on-drag"
          }
        >
          <View className="w-full max-w-form-width gap-4">
            {icon || title || hint ? (
              <View className="items-center gap-2">
                {icon}
                {title ? (
                  <Text
                    weight="strong"
                    accessibilityRole="header"
                    className="text-center text-title"
                  >
                    {title}
                  </Text>
                ) : null}
                {typeof hint === "string" ? (
                  <Text className="text-center text-normal text-fg-dim">
                    {hint}
                  </Text>
                ) : (
                  hint
                )}
              </View>
            ) : null}
            {children}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
