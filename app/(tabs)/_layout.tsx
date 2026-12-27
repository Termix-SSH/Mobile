import { useContext } from "react";
import { Tabs, usePathname } from "expo-router";
import { useTerminalSessions } from "@/contexts/TerminalSessionsContext";
import { BottomBar } from "@/screens/shell/BottomBar";
import { shellLayout } from "@/screens/shell/layout";
import { Rail } from "@/screens/shell/Rail";
import { useSidebar } from "@/screens/shell/store";
import { TABS } from "@/screens/shell/tabs";
import { BottomBarShown, SideBarShown } from "@/ui/bottom-inset";
import { useWindowInfo } from "@/utils/window-class";

export default function TabLayout() {
  const { sessions } = useTerminalSessions();
  const pathname = usePathname();
  const { hidden } = useSidebar();
  const layout = shellLayout(useWindowInfo(), hidden);
  const aroundSide = useContext(SideBarShown);
  const aroundBottom = useContext(BottomBarShown);

  // Phones hide the bar on a full screen session. On a tablet or a Duo the app
  // shell draws the navigation, beside every page.
  const hideTabBar =
    layout.onEveryPage ||
    (layout.fullScreenSessions &&
      !layout.tabsInSessions &&
      pathname === "/sessions" &&
      sessions.length > 0);
  const bottom = !hideTabBar && layout.nav === "bottom";
  const rail = !hideTabBar && layout.nav === "rail";

  return (
    <BottomBarShown.Provider value={aroundBottom || bottom}>
      <SideBarShown.Provider value={rail ? layout.railSide : aroundSide}>
        <Tabs
          // Keep the default detach. With it off, inactive tabs get display none and
          // Fabric deletes their native views, so terminals came back empty.
          tabBar={
            bottom ? () => <BottomBar /> : rail ? () => <Rail /> : () => null
          }
          screenOptions={{
            headerShown: false,
            tabBarPosition: rail ? layout.railSide : "bottom",
          }}
        >
          {TABS.map((tab) => (
            <Tabs.Screen
              key={tab.name}
              name={tab.name}
              options={{ title: tab.label }}
            />
          ))}
        </Tabs>
      </SideBarShown.Provider>
    </BottomBarShown.Provider>
  );
}
