import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { View, useColorScheme as useRNColorScheme } from "react-native";
import { vars } from "nativewind";
import * as SystemUI from "expo-system-ui";
import {
  styleVars,
  tripletToHex,
  uiColorsFor,
  type AppTheme,
  type ThemeId,
  type UiColors,
} from "@/constants/theme";
import { boxShadow } from "@/constants/tokens";
import {
  loadLook,
  resolveLook,
  setAccentChoice,
  setThemeChoice,
  useLookState,
  type LookState,
} from "@/core/look/look-store";
import { republishWithPreferences } from "@/widgets";

interface ThemeContextValue {
  /** What was picked on this phone and what the linked server has. */
  look: LookState;
  /** The theme on screen, accent included. */
  appTheme: AppTheme;
  isDark: boolean;
  accent: string; // hex, e.g. "#3574f0"
  accentTriplet: string; // "53 116 240"
  /** Null follows the linked server, or System without one. */
  setTheme: (theme: ThemeId | null) => void;
  /** A hex color, THEME_ACCENT, or null to follow the linked server. */
  setAccent: (accent: string | null) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const setTheme = (theme: ThemeId | null) =>
  void setThemeChoice(theme).catch(() => {});
const setAccent = (accent: string | null) =>
  void setAccentChoice(accent).catch(() => {});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useRNColorScheme();
  const look = useLookState();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    void loadLook().finally(() => setReady(true));
  }, []);

  const appTheme = useMemo(
    () => resolveLook(look, systemScheme),
    [look, systemScheme],
  );
  const isDark = appTheme.base === "dark";
  const accentTriplet = appTheme.vars.accent;
  const background = tripletToHex(appTheme.vars.content);

  // Root view color shows behind the keyboard and during screen changes.
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(background).catch(() => {});
  }, [background]);

  // The widgets carry the theme and accent in their snapshot. Without this the
  // home screen keeps the old ones until the next Hosts refresh.
  const published = useRef<AppTheme | null>(null);
  useEffect(() => {
    if (!ready) return;
    if (published.current && published.current !== appTheme)
      void republishWithPreferences();
    published.current = appTheme;
  }, [ready, appTheme]);

  const themeStyle = useMemo(
    () => vars(styleVars(appTheme.tokens)),
    [appTheme],
  );

  const value = useMemo<ThemeContextValue>(
    () => ({
      look,
      appTheme,
      isDark,
      accent: tripletToHex(accentTriplet),
      accentTriplet,
      setTheme,
      setAccent,
    }),
    [look, appTheme, isDark, accentTriplet],
  );

  // The `dark` class enables Tailwind dark: variants; the vars() style on the
  // same root view supplies every theme token.
  return (
    <ThemeContext.Provider value={value}>
      <View
        style={[{ flex: 1 }, themeStyle]}
        className={isDark ? "dark" : undefined}
      >
        {children}
      </View>
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}

/** Theme colors as hex, for style props on the session and keyboard surfaces. */
export function useUiColors(): UiColors {
  const { appTheme } = useTheme();
  return useMemo(() => uiColorsFor(appTheme), [appTheme]);
}

/** Resolve a token name (e.g. "accent", "fg-dim") to an rgb() string,
 *  optionally with alpha. Useful for non-className props (icon colors,
 *  WebView injection, chart fills). A shadow token comes back as the value of
 *  a boxShadow style. */
export function useThemeColor() {
  const { appTheme } = useTheme();
  return useCallback(
    (token: string, alpha = 1): string => {
      if (token.startsWith("shadow-"))
        return boxShadow(String(appTheme.tokens[token]));
      const triplet = appTheme.vars[token];
      // Every theme has the full token set; a typo shows as nothing.
      if (!triplet) return "transparent";
      return alpha >= 1
        ? `rgb(${triplet.split(" ").join(",")})`
        : `rgba(${triplet.split(" ").join(",")},${alpha})`;
    },
    [appTheme],
  );
}
