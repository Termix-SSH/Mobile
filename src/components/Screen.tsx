import { KeyboardAvoidingView, Platform, View } from "react-native";
import { useSideInsets, useTopInset } from "@/ui/bottom-inset";
import { BackButton, ViewHeader } from "@/ui/ViewHeader";

export { BackButton };

/** Header row: Back, title and subtitle, actions on the right. */
export function ScreenHeader({
  title,
  titleNode,
  subtitle,
  onBack,
  headerRight,
  status,
}: {
  title?: string;
  titleNode?: React.ReactNode;
  subtitle?: string;
  onBack?: () => void;
  /** A state badge at the right. */
  status?: React.ReactNode;
  headerRight?: React.ReactNode;
}) {
  return (
    <ViewHeader
      title={titleNode ?? title}
      subtitle={subtitle}
      onBack={onBack}
      status={status}
      actions={headerRight}
    />
  );
}

/** A whole screen: the safe areas, an optional header and the content area. */
export function Screen({
  title,
  titleNode,
  subtitle,
  onBack,
  headerRight,
  children,
  keyboardAvoiding,
  overlay,
  topBar,
  frameTop,
}: {
  title?: string;
  /** Drawn in place of the title, like the account switcher. */
  titleNode?: React.ReactNode;
  subtitle?: string;
  /** Shows a Back button on the left. */
  onBack?: () => void;
  headerRight?: React.ReactNode;
  children: React.ReactNode;
  /** Lift the body over the keyboard, for screens with text fields. */
  keyboardAvoiding?: boolean;
  /** Inline views drawn over the whole screen, header included. */
  overlay?: React.ReactNode;
  /** Drawn instead of the header, like the strip of a main tab. */
  topBar?: React.ReactNode;
  /** The children start with a header of their own. */
  frameTop?: boolean;
}) {
  const topInset = useTopInset();
  const side = useSideInsets();
  const hasHeader = !!(title || titleNode);
  const body = <View className="flex-1 bg-content">{children}</View>;

  return (
    <View
      // The status bar strip belongs to the header under it.
      className={`flex-1 ${hasHeader || topBar || frameTop ? "bg-frame" : "bg-content"}`}
      style={{
        paddingTop: topInset,
        paddingLeft: side.left,
        paddingRight: side.right,
      }}
    >
      {topBar}
      {hasHeader ? (
        <ScreenHeader
          title={title}
          titleNode={titleNode}
          subtitle={subtitle}
          onBack={onBack}
          headerRight={headerRight}
        />
      ) : null}
      {keyboardAvoiding ? (
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={{ flex: 1 }}
        >
          {body}
        </KeyboardAvoidingView>
      ) : (
        body
      )}
      {overlay}
    </View>
  );
}
