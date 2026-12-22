import { View } from "react-native";
import { Screen } from "@/components/Screen";
import { SIZES, SPACE } from "@/constants/tokens";
import { t } from "@/i18n";
import { palette } from "@/screens/palette/store";
import { Pane, SearchOpener } from "@/ui";
import { useCornerPad } from "@/ui/corner-pad";
import { useWindowInfo } from "@/utils/window-class";
import { AccountButton, Bell } from "./buttons";
import { shellLayout } from "./layout";
import { useSidebar } from "./store";

/** Search, the bell and the account, on top of every main tab. */
export function TopStrip() {
  const { onLayout, pad } = useCornerPad();
  return (
    <Pane
      onLayout={onLayout}
      tone="frame"
      edge="bottom"
      className="flex-row items-center gap-1"
      style={{
        minHeight: SIZES.touch + SPACE[1],
        paddingLeft: SPACE[3] + pad.left,
        paddingRight: SPACE[1] + pad.right,
      }}
    >
      <SearchOpener label={t("shell.search")} onPress={palette.open} />
      <Bell />
      <View className="max-w-[40%] shrink-0">
        <AccountButton />
      </View>
    </Pane>
  );
}

/**
 * A main tab. It has no title, the tabs say where you are. The strip on top is
 * left out beside the sidebar, which has the same things.
 */
export function MainScreen(
  props: Pick<
    React.ComponentProps<typeof Screen>,
    "children" | "overlay" | "keyboardAvoiding" | "frameTop"
  >,
) {
  const { hidden } = useSidebar();
  const { nav } = shellLayout(useWindowInfo(), hidden);
  return <Screen {...props} topBar={nav === "sidebar" ? null : <TopStrip />} />;
}
