import { StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Pane } from "@/ui";
import { SafeAreaPadded } from "@/ui/bottom-inset";

/** A full view over the session stage. The stage already keeps clear of the notch. */
export function StageOverlay({
  zIndex,
  top = "content",
  children,
}: {
  zIndex: number;
  /** The color behind the status bar. */
  top?: "content" | "frame";
  children: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Pane
      tone={top}
      style={[StyleSheet.absoluteFill, { zIndex, paddingTop: insets.top }]}
    >
      <SafeAreaPadded.Provider value>{children}</SafeAreaPadded.Provider>
    </Pane>
  );
}
