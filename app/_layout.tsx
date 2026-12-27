import { useEffect } from "react";
import { Stack } from "expo-router";
import {
  allowScreenCaptureAsync,
  preventScreenCaptureAsync,
} from "expo-screen-capture";
import { AppProvider, useAppContext } from "@/contexts/AppContext";
import { TerminalSessionsProvider } from "@/contexts/TerminalSessionsContext";
import { TerminalCustomizationProvider } from "@/contexts/TerminalCustomizationContext";
import { KeyboardProvider } from "@/contexts/KeyboardContext";
import { KeyPrefsProvider } from "@/features/terminal/keys/KeyPrefsContext";
import { ThemeProvider, useTheme } from "@/contexts/ThemeContext";
import { AppLockProvider, useAppLock } from "@/contexts/AppLockContext";
import { LockScreen } from "@/components/LockScreen";
import LinkFlow from "@/screens/link/LinkFlow";
import { AnalyticsHost } from "@/screens/analytics/ConsentPrompt";
import Welcome from "@/screens/onboarding/Welcome";
import { View, Platform, LogBox } from "react-native";
import { ReducedMotionConfig, ReduceMotion } from "react-native-reanimated";
import { Button } from "@/ui/Button";
import { LoadingState } from "@/ui/EmptyState";
import { Surface } from "@/ui/Surface";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { Toaster } from "@/ui/Toast";
import { ConfirmProvider } from "@/ui/Confirm";
import { useReduceMotion } from "@/ui/motion";
import { SudoPromptHost } from "@/screens/exec/SudoPromptHost";
import { PassphrasePromptHost } from "@/screens/exec/PassphrasePromptHost";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { WindowSizeRoot } from "@/utils/window-class";
import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import { FONT_MAP } from "@/constants/fonts";
import "../global.css";
import UpdateRequired from "@/screens/authentication/UpdateRequired";
import {
  SystemRequests,
  useSystemFeatures,
  WidgetDeepLinkHost,
  usePowerWidgetSync,
  useWidgetSync,
} from "@/widgets";
import { loadHostListPrefs } from "@/core/host-list-prefs";
import { loadUiPrefs } from "@/core/ui-prefs";
import { registerBuiltInFeatures } from "@/features";
import { usePluginFrameFeatures } from "@/features/plugin-webview/register";
import { AccountSwitcher } from "@/screens/accounts/AccountSwitcher";
import { ProxyGateHost } from "@/screens/accounts/ProxyGateHost";
import { HostLinks } from "@/screens/links/HostLinks";
import { OpenLinkHost } from "@/screens/links/OpenLinkHost";
import { ShortcutSheet } from "@/screens/shortcuts/ShortcutSheet";
import { useAppShortcuts } from "@/core/shortcuts/useAppShortcuts";
import { CommandPalette } from "@/screens/palette/CommandPalette";
import { AppShell } from "@/screens/shell/AppShell";
import { markStartup } from "@/core/perf/marks";
import { SHOWCASE } from "@/showcase/enabled";
import { ShowcaseHost } from "@/showcase/ShowcaseHost";
// Defines the background sync task, which must exist when the app loads.
import "@/core/sync/background";
// Same for the F-Droid alert check.
import "@/core/push/poll";
import { usePushNotifications } from "@/core/push/usePushNotifications";
import { KeepScreenOn } from "@/screens/sessions/KeepScreenOn";
import { t } from "@/i18n";

registerBuiltInFeatures();
markStartup("bundle");

// The native splash stays up until the first screen is ready, instead of a
// blank view and then a spinner.
SplashScreen.preventAutoHideAsync().catch(() => {});
const SPLASH_MAX_MS = 3000;

function RootLayoutContent() {
  const {
    authFlowVisible,
    welcomeVisible,
    finishWelcome,
    showUpdateScreen,
    isLoading,
    setIsLoading,
  } = useAppContext();
  const lock = useAppLock();
  const still = useReduceMotion();
  // While a full screen layer is up, screen readers must not reach what is under it.
  const covered = welcomeVisible || authFlowVisible || lock.covered;
  usePluginFrameFeatures();
  useAppShortcuts();
  useWidgetSync();
  useSystemFeatures();
  usePowerWidgetSync();
  usePushNotifications(!isLoading);

  useEffect(() => {
    if (isLoading) return;
    markStartup("ready");
    SplashScreen.hideAsync().catch(() => {});
  }, [isLoading]);

  if (isLoading) {
    return (
      <Surface className="flex-1 items-center justify-center">
        <LoadingState label={t("app.layout.initializing")} />
        <Button variant="normal" onPress={() => setIsLoading(false)}>
          {t("app.layout.cancel")}
        </Button>
      </Surface>
    );
  }

  if (showUpdateScreen) return <UpdateRequired />;

  // The tab shell always renders once loaded. When the user isn't connected,
  // the tabs themselves show a "no server connected" empty state. The auth flow
  // is layered on top as a dismissible full-screen overlay.
  return (
    <Surface className="flex-1">
      <View
        className="flex-1"
        accessibilityElementsHidden={covered}
        importantForAccessibility={covered ? "no-hide-descendants" : "auto"}
      >
        <AppShell>
          <Stack
            screenOptions={{
              headerShown: false,
              animation: still ? "none" : undefined,
            }}
          >
            <Stack.Screen name="index" options={{ headerShown: false }} />
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          </Stack>
        </AppShell>
      </View>
      {/* Home-screen widget taps: session navigation and the snippet run
          sheet. Mounted here so it is active for the whole session, including
          cold starts from a widget. */}
      <WidgetDeepLinkHost />
      <SystemRequests />
      <OpenLinkHost />
      <HostLinks />
      <KeepScreenOn />
      {SHOWCASE ? <ShowcaseHost /> : null}
      <CommandPalette />
      <ShortcutSheet />
      <AccountSwitcher />
      <ProxyGateHost />
      <AppLockGate />
      <AnalyticsHost hold={welcomeVisible || authFlowVisible} />
      {welcomeVisible ? (
        <Surface className="absolute inset-0" accessibilityViewIsModal>
          <Welcome onDone={finishWelcome} />
        </Surface>
      ) : null}
      {authFlowVisible ? (
        <Surface className="absolute inset-0" accessibilityViewIsModal>
          <LinkFlow />
        </Surface>
      ) : null}
    </Surface>
  );
}

function AppLockGate() {
  const { enabled, locked, covered, hideInSwitcher } = useAppLock();
  // Android hides the recents thumbnail with the secure flag; iOS uses the cover below.
  // Both work with App Lock off.
  const secure = hideInSwitcher && Platform.OS === "android";
  useEffect(() => {
    if (!secure) return;
    preventScreenCaptureAsync("termix-lock").catch(() => {});
    return () => {
      allowScreenCaptureAsync("termix-lock").catch(() => {});
    };
  }, [secure]);
  if (enabled && locked) return <LockScreen />;
  if (covered)
    return (
      <Surface className="absolute inset-0 z-50" accessibilityViewIsModal />
    );
  return null;
}

function ThemedStatusBar() {
  const { isDark } = useTheme();
  return <StatusBar style={isDark ? "light" : "dark"} />;
}

// Reanimated says so in development each time it is set. It is meant.
LogBox.ignoreLogs(["Reduced motion setting is overwritten"]);

export default function RootLayout() {
  const [loaded, fontError] = useFonts(FONT_MAP);
  // A font that fails to load falls back to the system font.
  const fontsLoaded = loaded || !!fontError;
  useEffect(() => {
    loadUiPrefs().catch(() => {});
    loadHostListPrefs().catch(() => {});
    // A slow start shows the loading screen, which has a Cancel button.
    const timer = setTimeout(
      () => SplashScreen.hideAsync().catch(() => {}),
      SPLASH_MAX_MS,
    );
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (fontsLoaded) markStartup("fonts");
  }, [fontsLoaded]);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <WindowSizeRoot>
        <SafeAreaProvider>
          <ThemeProvider>
            <ThemedStatusBar />
            {/* Libraries animate through this: toasts and lists jump. */}
            <ReducedMotionConfig mode={ReduceMotion.Always} />
            {!fontsLoaded ? (
              <Surface className="flex-1" />
            ) : (
              <AppLockProvider>
                <AppProvider>
                  <TerminalSessionsProvider>
                    <TerminalCustomizationProvider>
                      <KeyboardProvider>
                        <KeyPrefsProvider>
                          <ConfirmProvider>
                            <RootLayoutContent />
                          </ConfirmProvider>
                          <SudoPromptHost />
                          <PassphrasePromptHost />
                          {/* Store shots never show toasts. */}
                          {SHOWCASE ? null : <Toaster />}
                        </KeyPrefsProvider>
                      </KeyboardProvider>
                    </TerminalCustomizationProvider>
                  </TerminalSessionsProvider>
                </AppProvider>
              </AppLockProvider>
            )}
          </ThemeProvider>
        </SafeAreaProvider>
      </WindowSizeRoot>
    </GestureHandlerRootView>
  );
}
