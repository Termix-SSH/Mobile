import { Toaster as SonnerToaster } from "sonner-native";
import { CheckCircleIcon, XCircleIcon, InfoIcon, AlertIcon } from "@/ui/icons";
import { useTheme, useThemeColor } from "@/contexts/ThemeContext";
import { useKeyboard } from "@/contexts/KeyboardContext";
import {
  CORNERS,
  FONT_SIZES,
  LINE_HEIGHT,
  LINE_WIDTH,
  SIZES,
  SPACE,
} from "@/constants/tokens";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTransferActivity } from "@/core/transfers";
import { useWindowInfo } from "@/utils/window-class";
import { bottomBarHeight, shellLayout } from "@/screens/shell/layout";
import { useSidebar } from "@/screens/shell/store";
import { useFloatShadow } from "./float";
import { fontStyle } from "./Text";
import { useToastFloor } from "./toast-floor";

/** Toasts stop growing wider than this on tablets and opened foldables. */
const TOAST_MAX_WIDTH = 480;

const text = {
  ...fontStyle(false),
  fontSize: FONT_SIZES.normal,
  lineHeight: Math.round(FONT_SIZES.normal * LINE_HEIGHT),
};

/** App toaster: one at a time, a float whose icon carries the state. */
export function Toaster() {
  const { isDark } = useTheme();
  const color = useThemeColor();
  const shadow = useFloatShadow("menu");
  const { keyboardHeight, isKeyboardVisible } = useKeyboard();
  const insets = useSafeAreaInsets();
  const win = useWindowInfo();
  // Clear of the sidebar or rail, and on the right half when a fold splits the
  // screen. A rail in the Duo bar column sits inside the safe area.
  const shell = shellLayout(win, useSidebar().hidden);
  const rail = shell.railSide === "left" ? shell.navWidth : 0;
  const fold = win.fold?.axis === "vertical" ? win.fold.end : 0;
  const left = Math.max(insets.left + rail, fold);
  const right = insets.right;
  // The library puts the box at the left edge, so the margin centers it.
  const room = Math.max(0, win.width - left - right);
  const width = Math.min(TOAST_MAX_WIDTH, room);
  const container = { width, marginLeft: left + (room - width) / 2 };

  // One step above the bottom bar, with room for the transfer line, or the
  // status bar. While the keyboard is up, above that.
  const transfers = useTransferActivity().length ? SIZES.touch + SPACE[2] : 0;
  const bar =
    shell.nav === "bottom"
      ? bottomBarHeight(win) + transfers
      : shell.fitsSidebar
        ? SIZES.statusBar
        : 0;
  // The key row and tab bar of an open session.
  const floor = useToastFloor();
  const offset =
    Math.max(
      insets.bottom + bar,
      isKeyboardVisible ? keyboardHeight : 0,
      floor,
    ) + SPACE[2];

  return (
    <SonnerToaster
      theme={isDark ? "dark" : "light"}
      position="bottom-center"
      offset={offset}
      visibleToasts={1}
      animation={{ enter: "none", exit: "none" }}
      toastOptions={{
        toastContainerStyle: container,
        style: {
          ...shadow,
          // The library's own shadow.
          shadowOpacity: 0,
          elevation: 0,
          backgroundColor: color("frame"),
          borderWidth: LINE_WIDTH,
          borderColor: color("line"),
          borderRadius: CORNERS.card,
          marginHorizontal: SPACE[3],
          paddingHorizontal: SPACE[3],
          paddingVertical: SPACE[2],
        },
        toastContentStyle: { gap: SPACE[2], alignItems: "center" },
        titleStyle: { ...text, color: color("fg") },
        descriptionStyle: {
          ...text,
          fontSize: FONT_SIZES.small,
          marginTop: 0,
          color: color("fg-dim"),
        },
        // Same look as the normal Button.
        actionButtonStyle: {
          backgroundColor: color("hover"),
          borderWidth: LINE_WIDTH,
          borderColor: color("line"),
          borderRadius: CORNERS.control,
        },
        actionButtonTextStyle: { ...text, color: color("fg") },
      }}
      icons={{
        success: <CheckCircleIcon color={color("ok")} />,
        info: <InfoIcon color={color("link")} />,
        error: <XCircleIcon color={color("error")} />,
        warning: <AlertIcon color={color("warn")} />,
      }}
      richColors={false}
      closeButton
      // Time to read it, the same as the web app.
      duration={8000}
    />
  );
}
