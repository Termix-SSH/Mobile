import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Pane } from "@/ui";
import { useWindowInfo } from "@/utils/window-class";
import { bottomBarHeight } from "./layout";
import { TabButtons } from "./tabs";
import { TransferLine } from "./TransferLine";

/** The five tabs along the bottom of a phone, under a line for transfers. */
export function BottomBar() {
  const insets = useSafeAreaInsets();
  const win = useWindowInfo();
  return (
    <View>
      <TransferLine />
      <Pane
        tone="frame"
        edge="top"
        className="flex-row"
        style={{
          paddingBottom: insets.bottom,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        }}
      >
        <TabButtons edge="top" minHeight={bottomBarHeight(win)} grow />
      </Pane>
    </View>
  );
}
