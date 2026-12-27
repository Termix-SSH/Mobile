import React from "react";
import { View, Keyboard } from "react-native";
import { IconButton, Pane, TOOL_ROW_HEIGHT, useBottomInset } from "@/ui";
import {
  ArrowLeftIcon,
  PlusIcon,
  DashIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  StackIcon,
  SidebarCollapseIcon,
  SidebarExpandIcon,
} from "@/ui/icons";
import {
  SessionType,
  TerminalSession,
} from "@/contexts/TerminalSessionsContext";
import { useRouter } from "expo-router";
import { useWindowInfo } from "@/utils/window-class";
import { features } from "@/core/features";
import { TabStrip } from "./TabStrip";
import { t } from "@/i18n";

interface TabBarProps {
  sessions: TerminalSession[];
  activeSessionId: string | null;
  onTabPress: (sessionId: string) => void;
  onTabClose: (sessionId: string) => void;
  onToggleKeyboard?: () => void;
  isCustomKeyboardVisible: boolean;
  /** Shows or hides the keyboard on the active terminal. */
  onKeyboard: (action: "focus" | "blur") => void;
  /** The system keyboard is on screen, however it got there. */
  keyboardUp: boolean;
  onHideKeyboard?: () => void;
  onShowKeyboard?: () => void;
  keyboardIntentionallyHiddenRef: React.MutableRefObject<boolean>;
  activeSessionType?: SessionType;
  onShowConnections?: () => void;
  /** Tapping the active tab opens its menu. */
  onTabMenu?: (sessionId: string) => void;
  onTabMove?: (sessionId: string, toIndex: number) => void;
  /** Set when the window fits the sidebar. */
  sidebar?: { shown: boolean; toggle: () => void };
}

export default function TabBar({
  sessions,
  activeSessionId,
  onTabPress,
  onTabClose,
  onToggleKeyboard,
  isCustomKeyboardVisible,
  onKeyboard,
  keyboardUp,
  onHideKeyboard,
  onShowKeyboard,
  keyboardIntentionallyHiddenRef,
  activeSessionType,
  onShowConnections,
  onTabMenu,
  onTabMove,
  sidebar,
}: TabBarProps) {
  const router = useRouter();
  const { isShort } = useWindowInfo();
  const bottomInset = useBottomInset();

  const handleToggleSystemKeyboard = () => {
    if (!keyboardUp) {
      onShowKeyboard?.();
      setTimeout(() => {
        onKeyboard("focus");
      }, 50);
    } else {
      onHideKeyboard?.();
      // Keyboard.dismiss() only reaches RN text inputs; the terminal keeps
      // the keyboard up until it is blurred.
      onKeyboard("blur");
      Keyboard.dismiss();
    }
  };

  if (sessions.length === 0) {
    return null;
  }

  const hasInput = features.sessionHas(activeSessionType, "terminal-input");
  // Over a terminal the key row under it keeps clear of the home indicator.
  const pad = hasInput ? 0 : bottomInset;

  // Nothing here takes focus, or a hardware keyboard would leave the terminal.
  return (
    <Pane
      edge="top"
      className="flex-row items-center px-1"
      style={{ height: TOOL_ROW_HEIGHT + pad, paddingBottom: pad }}
      focusable={false}
    >
      <IconButton
        icon={StackIcon}
        label={t("sessions.navigation.tabBar.connections")}
        focusable={false}
        onPress={() => onShowConnections?.()}
      />
      {sidebar ? (
        <IconButton
          icon={sidebar.shown ? SidebarCollapseIcon : SidebarExpandIcon}
          label={
            sidebar.shown ? t("shell.sidebar.hide") : t("shell.sidebar.show")
          }
          focusable={false}
          onPress={sidebar.toggle}
        />
      ) : (
        <IconButton
          icon={ArrowLeftIcon}
          label={t("sessions.navigation.tabBar.backToHosts")}
          focusable={false}
          onPress={() => router.navigate("/hosts" as any)}
        />
      )}

      <View className="flex-1 justify-center px-1">
        <TabStrip
          sessions={sessions}
          activeSessionId={activeSessionId}
          compact={isShort}
          onTabPress={onTabPress}
          onTabClose={onTabClose}
          onTabMenu={onTabMenu}
          onTabMove={onTabMove}
        />
      </View>

      {hasInput && !isCustomKeyboardVisible ? (
        <IconButton
          icon={keyboardUp ? ChevronDownIcon : ChevronUpIcon}
          label={
            keyboardUp
              ? t("sessions.navigation.tabBar.hideKeyboard")
              : t("sessions.navigation.tabBar.showKeyboard")
          }
          focusable={false}
          onPress={handleToggleSystemKeyboard}
        />
      ) : null}
      {hasInput ? (
        <IconButton
          icon={isCustomKeyboardVisible ? DashIcon : PlusIcon}
          label={
            isCustomKeyboardVisible
              ? t("sessions.navigation.tabBar.hideKeysPanel")
              : t("sessions.navigation.tabBar.showKeysPanel")
          }
          active={isCustomKeyboardVisible}
          // Its filled look would else run the whole height of the row.
          small
          className="mx-2"
          focusable={false}
          onPress={() => onToggleKeyboard?.()}
        />
      ) : null}
    </Pane>
  );
}
