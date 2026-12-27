import { router } from "expo-router";
import type { SessionType } from "@/contexts/TerminalSessionsContext";
import { transferActivity } from "@/core/transfers";
import { palette } from "@/screens/palette/store";
import { openTab } from "@/screens/shell/navigate";
import { updateSidebar } from "@/screens/shell/store";
import type { SSHHost } from "@/types";
import { DOCKER_HOST, MAIN_HOST, SECOND_HOST } from "./seed";
import { setFirstCommand, waitForShell } from "./shell";
import { LIVE_ACTIVITY } from "./live-activity";
import { requestShowcase } from "./requests";
import { DEEP_SCENARIOS } from "./deep-scenarios";

/** What a scenario can do with the app. */
export interface ShowcaseControl {
  host(name: string): SSHHost;
  open(host: SSHHost, type: SessionType): Promise<void>;
  /** Ids of the open tabs, oldest first. */
  sessionIds(): string[];
  activate(sessionId: string): void;
  closeAll(): void;
  wait(ms: number): Promise<void>;
  /** The sign in that links a server, on its first step. */
  linkServer(): void;
  /** Links the fake server of showcase/server and makes it active. */
  server(): Promise<string>;
  /** Puts a host on that server and gives back its id. */
  serverHost(accountId: string): Promise<number>;
  accountSwitcher(): void;
  /** A point in the video a caption starts at. */
  mark(name: string): void;
}

export interface Scenario {
  id: string;
  /** Puts the app in the state the screenshot shows. */
  setup(ctl: ShowcaseControl): Promise<void>;
}

const FILES = "filemanager";

/** As many as src/showcase/Gallery.tsx has pages (a test checks). */
export const GALLERY_COUNT = 17;

async function terminal(ctl: ShowcaseControl, name = MAIN_HOST) {
  await ctl.open(ctl.host(name), "terminal");
}

export const SCENARIOS: Scenario[] = [
  {
    id: "hosts",
    setup: async () => openTab("/(tabs)/hosts"),
  },
  {
    id: "host-menu",
    setup: async (ctl) =>
      openTab(`/(tabs)/hosts?action=menu&id=${ctl.host(MAIN_HOST).id}`),
  },
  {
    id: "host-editor",
    setup: async (ctl) =>
      openTab(`/(tabs)/hosts?action=edit&id=${ctl.host(MAIN_HOST).id}`),
  },
  {
    id: "credentials",
    setup: async () => openTab("/(tabs)/hosts?action=credentials"),
  },
  {
    id: "home",
    setup: async () => openTab("/(tabs)/home"),
  },
  {
    id: "home-edit",
    async setup(ctl) {
      openTab("/(tabs)/home");
      await ctl.wait(1500);
      requestShowcase("editHome", null);
    },
  },
  {
    id: "notifications",
    setup: async () => {
      router.push("/tabs/settings/Notifications" as never);
    },
  },
  {
    id: "find",
    async setup(ctl) {
      openTab("/(tabs)/home");
      await ctl.wait(500);
      palette.open();
    },
  },
  {
    id: "welcome",
    setup: async () => requestShowcase("cover", "welcome"),
  },
  {
    id: "link",
    setup: async (ctl) => ctl.linkServer(),
  },
  {
    id: "lock",
    setup: async () => requestShowcase("cover", "lock"),
  },
  {
    id: "sessions",
    setup: async () => openTab("/(tabs)/sessions"),
  },
  // The sidebar with sessions under their hosts, and the status bar.
  {
    id: "sidebar",
    async setup(ctl) {
      await terminal(ctl);
      await ctl.open(ctl.host(DOCKER_HOST), FILES);
      setFirstCommand("docker ps");
      await terminal(ctl, DOCKER_HOST);
    },
  },
  // The tabs in a column, with the sidebar hidden. Phones have their bar.
  {
    id: "rail",
    async setup() {
      updateSidebar({ hidden: true });
      openTab("/(tabs)/tools");
    },
  },
  // The transfer line of a phone, over the tabs.
  {
    id: "transfers",
    async setup(ctl) {
      await ctl.open(ctl.host(DOCKER_HOST), FILES);
      const [sessionId] = ctl.sessionIds();
      transferActivity.register({
        sessionId,
        hostName: DOCKER_HOST,
        subscribe: () => () => {},
        read: () => ({ active: 2, failed: 0, done: 42, total: 100 }),
        cancel: () => {},
        clear: () => {},
      });
      openTab("/(tabs)/hosts");
    },
  },
  LIVE_ACTIVITY,
  {
    id: "terminal",
    setup: async (ctl) => terminal(ctl),
  },
  {
    id: "split",
    async setup(ctl) {
      setFirstCommand("docker ps");
      await terminal(ctl, DOCKER_HOST);
      setFirstCommand("fastfetch");
      await terminal(ctl);
      const [first] = ctl.sessionIds();
      await ctl.wait(400);
      requestShowcase("split", first ?? null);
    },
  },
  {
    id: "session-menu",
    async setup(ctl) {
      setFirstCommand("fastfetch");
      await terminal(ctl);
      await ctl.wait(600);
      requestShowcase("menu", ctl.sessionIds()[0]);
    },
  },
  ...["snippets", "history"].map((list) => ({
    id: `side-list-${list}`,
    async setup(ctl: ShowcaseControl) {
      setFirstCommand("fastfetch");
      await terminal(ctl);
      await ctl.wait(600);
      requestShowcase("sideList", list);
    },
  })),
  {
    id: "key-rows",
    setup: async () => {
      router.push("/tabs/settings/KeyboardCustomization" as never);
    },
  },
  {
    id: "files",
    setup: async (ctl) => ctl.open(ctl.host(DOCKER_HOST), FILES),
  },
  {
    id: "editor",
    async setup(ctl) {
      await ctl.open(ctl.host(DOCKER_HOST), FILES);
      await ctl.wait(1500);
      requestShowcase("openFile", "compose.yml");
    },
  },
  {
    id: "metrics",
    setup: async (ctl) => ctl.open(ctl.host(MAIN_HOST), "stats"),
  },
  {
    id: "docker",
    setup: async (ctl) => ctl.open(ctl.host(DOCKER_HOST), "docker"),
  },
  {
    id: "tunnels",
    setup: async (ctl) => ctl.open(ctl.host(MAIN_HOST), "tunnel"),
  },
  {
    id: "services",
    setup: async (ctl) => ctl.open(ctl.host(MAIN_HOST), "services"),
  },
  {
    id: "host-actions",
    setup: async (ctl) => {
      router.push({
        pathname: "/tabs/settings/HostActions" as never,
        params: { id: String(ctl.host(MAIN_HOST).id) },
      });
    },
  },
  {
    id: "approvals",
    setup: async () => {
      router.push("/tabs/settings/Approvals" as never);
    },
  },
  {
    id: "recordings",
    setup: async () => {
      router.push("/tabs/settings/Recordings" as never);
    },
  },
  {
    id: "recording",
    async setup(ctl) {
      router.push("/tabs/settings/Recording?id=1" as never);
      await ctl.wait(4000);
    },
  },
  {
    id: "run-history",
    setup: async () => {
      router.push("/tabs/settings/RunHistory" as never);
    },
  },
  {
    id: "host-transfer",
    setup: async () => {
      router.push("/tabs/settings/HostTransfer" as never);
    },
  },
  {
    id: "snippets",
    setup: async () => {
      router.push("/tabs/settings/Snippets" as never);
    },
  },
  // Settings and the pages that need a look of their own.
  {
    id: "settings",
    setup: async () => openTab("/(tabs)/settings"),
  },
  ...[
    ["look", "Section?id=appearance"],
    ["terminal", "TerminalCustomization"],
  ].map(([name, path]) => ({
    id: `settings-${name}`,
    setup: async () => {
      router.push(`/tabs/settings/${path}` as never);
    },
  })),
  ...[
    ["sync", "Sync"],
    ["plugins", "Plugins"],
    ["api-keys", "ApiKeys"],
  ].map(([id, path]) => ({
    id,
    setup: async (ctl: ShowcaseControl) => {
      await ctl.server();
      router.push(`/tabs/settings/${path}` as never);
    },
  })),
  {
    id: "account-switcher",
    setup: async (ctl) => {
      await ctl.server();
      openTab("/(tabs)/settings");
      await ctl.wait(800);
      ctl.accountSwitcher();
    },
  },
  {
    id: "tools",
    setup: async () => openTab("/(tabs)/tools"),
  },
  ...Array.from({ length: GALLERY_COUNT }, (_, i) => ({
    id: `gallery-${i + 1}`,
    setup: async () => {
      router.push(`/gallery?page=${i + 1}` as never);
    },
  })),
];

/** The App Preview: about 25 seconds through the main screens. */
// Each caption mark comes after its screen opens, so the caption never shows
// over the screen before it.
export async function tour(ctl: ShowcaseControl): Promise<void> {
  openTab("/(tabs)/hosts");
  ctl.mark("hosts");
  await ctl.wait(3500);

  setFirstCommand(null);
  ctl.mark("terminal");
  await terminal(ctl);
  const shell = await waitForShell();
  await ctl.wait(1200);
  await shell?.type("fastfetch");
  await ctl.wait(1800);
  await shell?.type("docker ps");
  await ctl.wait(2200);

  await ctl.open(ctl.host(DOCKER_HOST), FILES);
  ctl.mark("files");
  await ctl.wait(4000);

  await ctl.open(ctl.host(SECOND_HOST), "stats");
  ctl.mark("metrics");
  await ctl.wait(4500);

  await ctl.open(ctl.host(DOCKER_HOST), "docker");
  ctl.mark("docker");
  await ctl.wait(4000);
}

export function findScenario(id: string): Scenario | null {
  return [...SCENARIOS, ...DEEP_SCENARIOS].find((s) => s.id === id) ?? null;
}
