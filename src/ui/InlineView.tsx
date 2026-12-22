import { useCallback, useEffect } from "react";
import {
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useWindowInfo } from "@/utils/window-class";
import { SPACE } from "@/constants/tokens";
import { PaddedBox } from "./row";
import { ViewHeader } from "./ViewHeader";
import { useBottomInset, useSideInsets, useTopInset } from "./bottom-inset";

/**
 * What used to be a full screen modal: a view that covers the screen it was
 * opened from, with a Back button. Put it last inside a full screen parent.
 */
export function InlineView({
  open,
  onClose,
  title,
  subtitle,
  icon,
  actions,
  header,
  footer,
  onBeforeClose,
  scroll = true,
  bare = false,
  safeTop,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  subtitle?: string;
  icon?: React.ReactNode;
  /** Buttons on the right of the header. */
  actions?: React.ReactNode;
  /** In place of the whole header row, like a FormHeader. */
  header?: React.ReactNode;
  /** Pinned under the body, usually Cancel and Save. */
  footer?: React.ReactNode;
  /** Return false to stay open, for an unsaved changes guard. */
  onBeforeClose?: () => boolean | Promise<boolean>;
  scroll?: boolean;
  /** Draw children edge to edge, for views with their own layout. */
  bare?: boolean;
  /** Pad for the status bar. By default only when the parent does not. */
  safeTop?: boolean;
  children: React.ReactNode;
}) {
  const { isWide } = useWindowInfo();
  const topInset = useTopInset();
  const side = useSideInsets();
  const bottomInset = useBottomInset();
  // The strip on top is part of the row under it. A form header is a row of
  // buttons on a tablet, on the content color.
  const strip = header && isWide ? "bg-content" : "bg-frame";

  const requestClose = useCallback(async () => {
    if (onBeforeClose && !(await onBeforeClose())) return;
    onClose();
  }, [onBeforeClose, onClose]);

  useEffect(() => {
    if (!open) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      void requestClose();
      return true;
    });
    return () => sub.remove();
  }, [open, requestClose]);

  if (!open) return null;

  const body = bare ? children : <View className="gap-3 p-3">{children}</View>;

  return (
    <PaddedBox.Provider value={null}>
      <View
        accessibilityViewIsModal
        onAccessibilityEscape={() => void requestClose()}
        style={[
          StyleSheet.absoluteFill,
          {
            zIndex: 50,
            paddingTop: (safeTop ?? true) ? topInset : 0,
            paddingLeft: side.left,
            paddingRight: side.right,
          },
        ]}
        className={strip}
      >
        <KeyboardAvoidingView
          // Edge to edge Android no longer resizes for the keyboard.
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={{ flex: 1 }}
        >
          {header ?? (
            <ViewHeader
              title={title}
              subtitle={subtitle}
              icon={icon}
              onBack={() => void requestClose()}
              actions={actions}
            />
          )}
          {scroll ? (
            <ScrollView
              className="flex-1 bg-content"
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{
                paddingBottom: footer ? 0 : bottomInset,
              }}
            >
              {body}
            </ScrollView>
          ) : (
            <View className="flex-1 bg-content">{body}</View>
          )}
          {footer ? (
            <View
              className="border-t border-line bg-frame px-3 pt-3"
              style={{ paddingBottom: Math.max(bottomInset, SPACE[3]) }}
            >
              {footer}
            </View>
          ) : null}
        </KeyboardAvoidingView>
      </View>
    </PaddedBox.Provider>
  );
}

/** A page inside a screen, with Back, a title and its actions on top. */
export const SubPage = InlineView;
