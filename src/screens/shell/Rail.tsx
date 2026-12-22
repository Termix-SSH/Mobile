import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SIZES, SPACE } from "@/constants/tokens";
import { t } from "@/i18n";
import { IconButton, Pane } from "@/ui";
import { SidebarExpandIcon } from "@/ui/icons";
import { useWindowInfo } from "@/utils/window-class";
import { belowCrease, RAIL_WIDTH, shellLayout } from "./layout";
import { updateSidebar } from "./store";
import { TabButtons } from "./tabs";

/**
 * The tabs in a narrow column: on a phone held sideways, with the sidebar
 * hidden, and on iPhone Duo in the column the system keeps for its bars. There
 * the tabs sit at the bottom, like Apple's own vertical tab bars.
 */
export function Rail() {
  const insets = useSafeAreaInsets();
  const win = useWindowInfo();
  const { railSide, railInBar, fitsSidebar } = shellLayout(win, true);
  const edgeInset = railSide === "left" ? insets.left : insets.right;
  const pad = win.isShort ? 0 : SPACE[2];
  return (
    <Pane
      testID="shell-rail"
      tone="frame"
      edge={railSide === "left" ? "right" : "left"}
      className={railInBar ? "justify-end" : ""}
      style={{
        paddingTop: insets.top + (railInBar ? 0 : pad),
        paddingBottom: Math.max(insets.bottom, belowCrease(win)) + pad,
        // The bar column is the safe area, so the rail fills it and adds
        // nothing. A notch comes on top of the rail instead.
        ...(railInBar
          ? { width: edgeInset }
          : {
              width: RAIL_WIDTH + edgeInset,
              [railSide === "left" ? "paddingLeft" : "paddingRight"]: edgeInset,
            }),
      }}
    >
      {fitsSidebar ? (
        <View className="items-center pb-2">
          <IconButton
            icon={SidebarExpandIcon}
            label={t("shell.sidebar.show")}
            onPress={() => updateSidebar({ hidden: false })}
          />
        </View>
      ) : null}
      <TabButtons
        edge={railSide}
        minHeight={win.isShort ? SIZES.touch : SIZES.touch + SPACE[4]}
        grow={win.isShort}
      />
    </Pane>
  );
}
