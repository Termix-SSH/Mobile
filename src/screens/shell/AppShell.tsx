import { useMemo } from "react";
import { View } from "react-native";
import { usePathname } from "expo-router";
import { useKeyboard } from "@/contexts/KeyboardContext";
import { useTerminalSessions } from "@/contexts/TerminalSessionsContext";
import { BottomBarShown, SideBarShown } from "@/ui/bottom-inset";
import { useWindowInfo } from "@/utils/window-class";
import { useRememberPage } from "./last-page";
import { shellLayout } from "./layout";
import { Rail } from "./Rail";
import { isRunning, useRunning } from "./running";
import { Sidebar } from "./Sidebar";
import { StatusBar } from "./StatusBar";
import { useSidebar } from "./store";

/**
 * The frame around every page of a tablet or an open Duo: the sidebar or the
 * rail beside it and the status bar under it. Phones only get their page, the
 * tab screens draw their own bar.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const win = useWindowInfo();
  const { hidden } = useSidebar();
  const layout = shellLayout(win, hidden);
  const { isKeyboardVisible } = useKeyboard();
  const { sessions } = useTerminalSessions();
  const onSessions = usePathname() === "/sessions";
  const running = useRunning(layout.fitsSidebar);
  useRememberPage();

  const nav = !layout.onEveryPage ? null : layout.nav === "sidebar" ? (
    <Sidebar />
  ) : (
    <Rail />
  );
  const side = nav ? layout.railSide : null;
  // The keyboard and the keys of a laptop fold are measured from the bottom of
  // the window, so nothing may sit under the sessions then.
  const statusBar =
    layout.fitsSidebar &&
    !isKeyboardVisible &&
    !layout.laptop &&
    (isRunning(running) || (onSessions && sessions.length > 0));

  // The page keeps its place in here whatever comes or goes around it. Moving
  // it would start every screen and terminal over.
  const page = useMemo(
    () => (
      <View className="flex-1 overflow-hidden" collapsable={false}>
        {children}
      </View>
    ),
    [children],
  );
  return (
    <SideBarShown.Provider value={side}>
      <BottomBarShown.Provider value={statusBar}>
        <View className="flex-1" collapsable={false}>
          <View className="flex-1 flex-row" collapsable={false}>
            {side === "left" ? nav : null}
            {page}
            {side === "right" ? nav : null}
          </View>
          {statusBar ? <StatusBar running={running} /> : null}
        </View>
      </BottomBarShown.Provider>
    </SideBarShown.Provider>
  );
}
