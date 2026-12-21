import { Toaster as SonnerToaster } from "sonner-native";
import { CheckCircleIcon, XCircleIcon, InfoIcon, AlertIcon } from "@/ui/icons";
import { useTheme, useThemeColor } from "@/contexts/ThemeContext";
import { useKeyboard } from "@/contexts/KeyboardContext";
import {
  CORNERS,
  FONT_SIZES,
  LINE_HEIGHT,
  LINE_WIDTH,
  SPACE,
} from "@/constants/tokens";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useWindowInfo } from "@/utils/window-class";
import {
  bottomBarHeight,
  SIDEBAR_WIDTH,
  shellLayout,
} from "@/screens/shell/layout";
import { useFloatShadow } from "./float";
import { fontStyle } from "./Text";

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
  // Clear of the side rail, and on the right half when a fold splits the screen.
  // A rail in the Duo bar column sits inside the safe area, so it adds nothing.
  const shell = shellLayout(win, 0);
  const rail =
    shell.nav === "side" && shell.railSide === "left" && !shell.railInBar
      ? SIDEBAR_WIDTH
      : 0;
  const fold = win.fold?.axis === "vertical" ? win.fold.end : 0;
  const left = Math.max(insets.left + rail, fold);
  const right = insets.right;
  // The list centers each toast, so a margin of the difference centers it between the edges.
  const shift = left - right;
  const container = {
    width: Math.min(TOAST_MAX_WIDTH, Math.max(0, win.width - left - right)),
    marginLeft: Math.max(0, shift),
    marginRight: Math.max(0, -shift),
  };

  // One step above the bottom bar, or the keyboard while it is up.
  const bar = shell.nav === "bottom" ? bottomBarHeight(win) : 0;
  const offset =
    Math.max(insets.bottom + bar, isKeyboardVisible ? keyboardHeight : 0) +
    SPACE[2];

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
      duration={4000}
    />
  );
}
