import { useEffect, useRef, useState } from "react";
import { PixelRatio, StyleSheet, View } from "react-native";
import { useRootNavigationState } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAppContext } from "@/contexts/AppContext";
import { useTerminalSessions } from "@/contexts/TerminalSessionsContext";
import { useTheme } from "@/contexts/ThemeContext";
import { THEME_ACCENT } from "@/core/look/look-store";
import { LOCAL_ACCOUNT_ID } from "@/core/accounts/types";
import { setConsent } from "@/core/analytics/consent";
import { repositoriesFor } from "@/core/data/repositories";
import { localStores } from "@/core/db/stores";
import { markOnboardingDone } from "@/core/onboarding";
import { setUiPrefs } from "@/core/ui-prefs";
import { FrameMonitor } from "@/modules/termix-frame-monitor";
import { LockScreen } from "@/components/LockScreen";
import Welcome from "@/screens/onboarding/Welcome";
import ShareTarget from "@/screens/share/ShareTarget";
import type { SSHHost } from "@/types";
import UpdateRequired from "@/screens/authentication/UpdateRequired";
import { DEFAULT_SIDEBAR, updateSidebar } from "@/screens/shell/store";
import { showStacks } from "./backends";
import { SHOWCASE } from "./enabled";
import { onShowcaseRequest, type ShowcaseRequests } from "./requests";
import { findScenario, tour, type ShowcaseControl } from "./scenarios";
import { seedShowcase } from "./seed";
import {
  linkShowcaseServer,
  removeShowcaseServer,
  showcaseServerHost,
} from "./server";
import { setFirstCommand } from "./shell";
import { TapRoot } from "./tap";
import { parseShowcaseUrl } from "./url";

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
/** Time for lists, charts and the terminal to draw before the shot. */
const SETTLE_MS = 3000;

/** What another app shares in the shot of the page for it. */
const SHARED = [
  { path: "file:///backup.tar.gz", name: "backup.tar.gz", size: 48_234_496 },
  { path: "file:///notes.txt", name: "notes.txt", size: 2_140 },
];

/** The capture scripts wait for these lines in the device log. */
function log(line: string) {
  FrameMonitor?.log(`SHOWCASE_${line}`);
  console.log(`SHOWCASE_${line}`);
}

async function localReady(timeoutMs = 20_000): Promise<boolean> {
  const until = Date.now() + timeoutMs;
  while (Date.now() < until) {
    const s = localStores.getState();
    if (s.available && s.unlocked) return true;
    await wait(100);
  }
  return false;
}

/**
 * Showcase builds only: reads the scenario the capture script launched the
 * app with, seeds This device and opens the screen to capture.
 */
export function ShowcaseHost() {
  const nav = useRootNavigationState();
  const app = useAppContext();
  const theme = useTheme();
  const tabs = useTerminalSessions();
  const insets = useSafeAreaInsets();
  const latest = useRef({ app, theme, tabs, insets });
  latest.current = { app, theme, tabs, insets };
  const started = useRef(false);
  const [cover, setCover] = useState<ShowcaseRequests["cover"] | null>(null);
  useEffect(() => onShowcaseRequest("cover", setCover), []);

  useEffect(() => {
    if (!SHOWCASE || started.current || !nav?.key || app.isLoading) return;
    const launch = parseShowcaseUrl(FrameMonitor?.launchUrl());
    if (!launch) return;
    started.current = true;

    // Pixel insets let the capture crop off the status bar and home bar.
    // An unfolded iPhone Duo has its status bar on the side.
    const insets = () => {
      const { top, bottom, left, right } = latest.current.insets;
      const px = (n: number) => Math.round(n * PixelRatio.get());
      return `insets=${[top, bottom, left, right].map(px).join(",")}`;
    };
    const run = async () => {
      const t0 = Date.now();
      // Left by the screenshot before this one.
      await removeShowcaseServer();
      await setConsent("off");
      await markOnboardingDone();
      latest.current.theme.setTheme(launch.theme);
      latest.current.theme.setAccent(launch.accent ?? THEME_ACCENT);
      if (latest.current.app.welcomeVisible) {
        latest.current.app.finishWelcome("standalone");
      }
      if (!(await localReady())) {
        log("FAILED local store not open");
        return;
      }
      const repos = repositoriesFor(
        { id: LOCAL_ACCOUNT_ID, kind: "local" },
        null,
      );
      const hosts = await seedShowcase(repos);
      latest.current.tabs.closeAllSessions();
      // Kept from the scenario before this one.
      updateSidebar(DEFAULT_SIDEBAR);
      await setUiPrefs({ textSize: "default" });
      showStacks(false);
      setFirstCommand("fastfetch");
      await wait(500);

      const ctl: ShowcaseControl = {
        host(name) {
          const host = hosts.get(name);
          if (!host) throw new Error(`No showcase host ${name}`);
          return host as SSHHost;
        },
        async open(host, type) {
          await latest.current.tabs.navigateToSessions(host, type, {
            quiet: true,
          });
          await wait(300);
        },
        sessionIds: () => latest.current.tabs.sessions.map((s) => s.id),
        activate: (id) => latest.current.tabs.setActiveSession(id),
        closeAll: () => latest.current.tabs.closeAllSessions(),
        wait,
        server: linkShowcaseServer,
        serverHost: showcaseServerHost,
        accountSwitcher: () => latest.current.app.openAccountSwitcher(),
        linkServer: () => latest.current.app.openAuthFlow("server"),
        mark: (name) => log(`MARK ${name} ${Date.now() - t0}`),
      };

      if (launch.video) {
        log(`START ${Date.now() - t0} ${insets()}`);
        await tour(ctl);
        log(`DONE ${Date.now() - t0}`);
        return;
      }
      const scenario = findScenario(launch.scenario);
      if (!scenario) {
        log(`FAILED unknown scenario ${launch.scenario}`);
        return;
      }
      await scenario.setup(ctl);
      await wait(SETTLE_MS);
      log(`READY ${scenario.id} ${insets()}`);
    };
    run().catch((e) => log(`FAILED ${e instanceof Error ? e.message : e}`));
  }, [nav?.key, app.isLoading]);

  if (!cover) return <TapRoot />;
  return (
    // The same layer the app draws these on, but with nothing to sign in to.
    <View style={StyleSheet.absoluteFill} className="z-50">
      <TapRoot />
      {cover === "welcome" ? (
        <Welcome onDone={() => setCover(null)} />
      ) : cover === "update" ? (
        <UpdateRequired />
      ) : cover === "share" ? (
        <ShareTarget shared={SHARED} />
      ) : (
        <LockScreen onVerifyPin={async () => false} />
      )}
    </View>
  );
}
