import { AccessibilityInfo } from "react-native";
import { toast as sonnerToast } from "sonner-native";

// The toast library draws but never speaks, so screen readers are told here.
function announce(m: string, description?: string) {
  AccessibilityInfo.announceForAccessibility(
    description ? `${m}. ${description}` : m,
  );
}

export const toast = {
  success: (m: string, description?: string) => {
    announce(m, description);
    return sonnerToast.success(m, { description });
  },
  error: (m: string, description?: string) => {
    announce(m, description);
    return sonnerToast.error(m, { description });
  },
  warning: (m: string, description?: string) => {
    announce(m, description);
    return sonnerToast.warning(m, { description });
  },
  info: (m: string, description?: string) => {
    announce(m, description);
    return sonnerToast.info(m, { description });
  },
  message: (m: string, description?: string) => {
    announce(m, description);
    return sonnerToast(m, { description });
  },
};

// Back-compat alias for existing call sites that import showToast.
export const showToast = {
  success: toast.success,
  error: toast.error,
  warning: toast.warning,
  info: toast.info,
  default: toast.message,
};
