import React from "react";
import { View, Keyboard, StyleSheet } from "react-native";
import { Touchable } from "@/ui/Touchable";
import { useSafeAreaInsets } from "react-native-safe-area-context";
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
import { getTabBarHeight, getButtonSize } from "@/utils/responsive";
import { useUiColors } from "@/contexts/ThemeContext";
import { features } from "@/core/features";
import { TabStrip } from "./TabStrip";
import { t } from "@/i18n";

interface TabBarProps {
  sessions: TerminalSession[];
  activeSessionId: string | null;
  onTabPress: (sessionId: string) => void;
  onTabClose: (sessionId: string) => void;
  onAddSession?: () => void;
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
  hasBackgroundSessions?: boolean;
  /** Tapping the active tab opens its menu. */
  onTabMenu?: (sessionId: string) => void;
  onTabMove?: (sessionId: string, toIndex: number) => void;
  /** Set when the window fits the host list beside sessions. */
  hostsPane?: { shown: boolean; toggle: () => void };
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
  hostsPane,
}: TabBarProps) {
  const ui = useUiColors();
  const router = useRouter();
  const { isLandscape, isShort } = useWindowInfo();
  const insets = useSafeAreaInsets();

  const tabBarHeight = getTabBarHeight(isLandscape, isShort);
  const buttonSize = getButtonSize(isLandscape, 44, isShort);

  const needsBottomPadding = !features.sessionHas(
    activeSessionType,
    "terminal-input",
  );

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
  const iconSize = isLandscape ? 16 : 18;

  return (
    <View
      style={{
        backgroundColor: ui.background,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: ui.border,
        height: tabBarHeight + (needsBottomPadding ? insets.bottom : 0),
        paddingBottom: needsBottomPadding ? insets.bottom : 0,
      }}
      focusable={false}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          height: tabBarHeight,
          paddingHorizontal: 6,
          gap: isLandscape ? 4 : 6,
        }}
      >
        <BarButton
          label={t("sessions.navigation.tabBar.connections")}
          size={buttonSize}
          onPress={() => onShowConnections?.()}
        >
          <StackIcon size={iconSize} color={ui.text} />
        </BarButton>
        {hostsPane ? (
          <BarButton
            label={
              hostsPane.shown
                ? t("sessions.navigation.tabBar.hideHostList")
                : t("sessions.navigation.tabBar.showHostList")
            }
            size={buttonSize}
            onPress={hostsPane.toggle}
          >
            {hostsPane.shown ? (
              <SidebarCollapseIcon size={iconSize} color={ui.text} />
            ) : (
              <SidebarExpandIcon size={iconSize} color={ui.text} />
            )}
          </BarButton>
        ) : (
          <BarButton
            label={t("sessions.navigation.tabBar.backToHosts")}
            size={buttonSize}
            onPress={() => router.navigate("/hosts" as any)}
          >
            <ArrowLeftIcon size={iconSize} color={ui.text} />
          </BarButton>
        )}

        <View style={{ flex: 1, justifyContent: "center" }}>
          <TabStrip
            sessions={sessions}
            activeSessionId={activeSessionId}
            compact={isLandscape}
            height={buttonSize}
            onTabPress={onTabPress}
            onTabClose={onTabClose}
            onTabMenu={onTabMenu}
            onTabMove={onTabMove}
          />
        </View>

        {hasInput && !isCustomKeyboardVisible ? (
          <BarButton
            label={
              !keyboardUp
                ? t("sessions.navigation.tabBar.showKeyboard")
                : t("sessions.navigation.tabBar.hideKeyboard")
            }
            size={buttonSize}
            onPress={handleToggleSystemKeyboard}
          >
            {!keyboardUp ? (
              <ChevronUpIcon size={iconSize} color={ui.text} />
            ) : (
              <ChevronDownIcon size={iconSize} color={ui.text} />
            )}
          </BarButton>
        ) : null}

        {hasInput ? (
          <BarButton
            label={
              isCustomKeyboardVisible
                ? t("sessions.navigation.tabBar.hideKeysPanel")
                : t("sessions.navigation.tabBar.showKeysPanel")
            }
            size={buttonSize}
            active={isCustomKeyboardVisible}
            onPress={() => onToggleKeyboard?.()}
          >
            {isCustomKeyboardVisible ? (
              <DashIcon size={iconSize} color={ui.brand} />
            ) : (
              <PlusIcon size={iconSize} color={ui.text} />
            )}
          </BarButton>
        ) : null}
      </View>
    </View>
  );
}

/** A square bar button, flat like the app's muted Button. */
function BarButton({
  label,
  size,
  active = false,
  onPress,
  children,
}: {
  label: string;
  size: number;
  active?: boolean;
  onPress: () => void;
  children: React.ReactNode;
}) {
  const ui = useUiColors();
  return (
    <Touchable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      focusable={false}
      className="items-center justify-center"
      activeOpacity={0.6}
      style={{
        width: size,
        height: size,
        backgroundColor: active ? `${ui.brand}26` : ui.muted,
      }}
    >
      {children}
    </Touchable>
  );
}
