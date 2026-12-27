import { router } from "expo-router";
import { setUiPrefs } from "@/core/ui-prefs";
import { shortcutSheet } from "@/core/shortcuts";
import { transferActivity } from "@/core/transfers";
import { palette } from "@/screens/palette/store";
import { openTab } from "@/screens/shell/navigate";
import { showStacks } from "./backends";
import { requestShowcase } from "./requests";
import type { Scenario, ShowcaseControl } from "./scenarios";
import { DOCKER_HOST, MAIN_HOST } from "./seed";
import { SHOWCASE_SERVER } from "./server";
import { setFirstCommand } from "./shell";
import { fill, scrollDown, tap } from "./tap";

// The screens behind a tap: forms, sheets, menus and sub pages. They are only
// for preview shots, so everyone changing the UI can look at all of it.

type Ctl = ShowcaseControl;
type Step = (ctl: Ctl) => unknown;

const press =
  (...labels: string[]): Step =>
  async () => {
    for (const label of labels) await tap(label);
  };

const go =
  (path: string): Step =>
  () =>
    path.startsWith("/(tabs)")
      ? openTab(path as never)
      : router.push(`/tabs/settings/${path}` as never);

const settle: Step = (ctl) => ctl.wait(900);
const server: Step = (ctl) => ctl.server();
const session =
  (type: Parameters<Ctl["open"]>[1], name = MAIN_HOST): Step =>
  (ctl) =>
    ctl.open(ctl.host(name), type);

const scene = (id: string, ...steps: Step[]): Scenario => ({
  id,
  async setup(ctl) {
    for (const step of steps) {
      await step(ctl);
      await settle(ctl);
    }
  },
});

/** Opens the server's own settings pages, so they have something to say. */
const onServer = (id: string, path: string, ...steps: Step[]) =>
  scene(id, server, go(path), ...steps);

const docker = session("docker", DOCKER_HOST);
const files = session("filemanager", DOCKER_HOST);
const services = session("services");
const editHost: Step = (ctl) =>
  openTab(`/(tabs)/hosts?action=edit&id=${ctl.host(MAIN_HOST).id}` as never);
const hostPage =
  (path: string): Step =>
  (ctl) =>
    router.push(`/tabs/settings/${path}?id=${ctl.host(MAIN_HOST).id}` as never);
const largeText: Step = () => setUiPrefs({ textSize: "large" });

export const DEEP_SCENARIOS: Scenario[] = [
  // Hosts and logins.
  scene("host-new", go("/(tabs)/hosts?action=new")),
  scene("host-new-errors", go("/(tabs)/hosts?action=new"), press("Save")),
  scene("host-editor-end", editHost, scrollDown),
  scene("host-editor-test", editHost, press("Test")),
  scene("quick-connect", go("/(tabs)/hosts?action=quick")),
  scene("hosts-menu", go("/(tabs)/hosts"), press("More")),
  scene("hosts-filter", go("/(tabs)/hosts"), press("Filters and tags")),
  scene("hosts-select", go("/(tabs)/hosts"), press("More", "Select hosts")),
  scene("hosts-reorder", go("/(tabs)/hosts"), press("More", "Reorder hosts")),
  scene(
    "hosts-customize",
    go("/(tabs)/hosts"),
    press("More", "Customize list"),
  ),
  scene(
    "login-new",
    go("/(tabs)/hosts?action=credentials"),
    press("Add credential"),
  ),
  scene(
    "login-key",
    go("/(tabs)/hosts?action=credentials"),
    press("Add credential", "SSH key"),
  ),
  scene("host-share", hostPage("HostShare")),
  scene("host-scan", go("HostTransfer"), press("Scan a code")),
  scene("host-export", go("HostTransfer"), scrollDown),
  scene("host-defaults", server, go("HostDefaults")),
  scene("host-access", async (ctl) => {
    const id = await ctl.serverHost(await ctl.server());
    router.push(`/tabs/settings/HostAccess?id=${id}` as never);
  }),
  scene("host-action", hostPage("HostActions"), press("Install updates")),

  // Snippets.
  scene("snippet", go("Snippets"), press("Update packages")),
  scene("snippet-new", go("Snippets"), press("New")),
  scene("snippet-transfer", go("Snippets"), press("Import and export")),
  scene(
    "snippet-run",
    go("Snippets"),
    press("Update packages", "Run on hosts"),
  ),

  // Tools on a host.
  scene("container", docker, press("nginx")),
  scene("container-stats", docker, press("nginx", "Stats")),
  scene("container-console", docker, press("nginx", "Console")),
  scene("stacks", () => showStacks(true), docker, press("Stacks")),
  scene("stack", () => showStacks(true), docker, press("Stacks", "web")),
  scene("unit", services, press("nginx")),
  scene("journal", services, press("Journal")),
  scene("metrics-end", session("stats"), scrollDown),
  scene("files-menu", files, press("More")),
  scene("file-menu", files, press("More for compose.yml")),
  scene("file-properties", files, press("More for compose.yml", "Properties")),
  scene(
    "file-permissions",
    files,
    press("More for compose.yml", "Permissions"),
  ),
  scene("files-select", files, press("More for compose.yml", "Select")),
  scene("files-copy", files, press("More for compose.yml", "Copy to")),
  scene("files-transfers", files, press("More", "Transfers")),
  scene("tab-rename", session("terminal"), async (ctl) => {
    requestShowcase("menu", ctl.sessionIds()[0]);
    await ctl.wait(600);
    await tap("Rename");
  }),
  scene("terminal-files", session("terminal"), async (ctl) => {
    requestShowcase("menu", ctl.sessionIds()[0]);
    await ctl.wait(600);
    await tap("Show Files panel");
  }),
  scene("connections", session("terminal"), press("Connections")),
  scene("status-connections", session("terminal"), press("1 connected")),
  scene("transfers-failed", files, async (ctl) => {
    const [sessionId] = ctl.sessionIds();
    transferActivity.register({
      sessionId,
      hostName: DOCKER_HOST,
      subscribe: () => () => {},
      read: () => ({ active: 0, failed: 2, done: 100, total: 100 }),
      cancel: () => {},
      clear: () => {},
    });
    openTab("/(tabs)/hosts");
  }),
  scene("shortcuts", go("/(tabs)/hosts"), () => shortcutSheet.open()),
  scene(
    "find-typed",
    go("/(tabs)/home"),
    () => palette.open(),
    () => fill("Find anything", "web"),
  ),
  scene("sidebar-pages", go("/(tabs)/home"), press("Pages", "Pinned pages")),
  scene("home-end", go("/(tabs)/home"), scrollDown),
  scene(
    "home-server",
    async (ctl) => ctl.serverHost(await ctl.server()),
    go("/(tabs)/home"),
  ),
  scene("tool-host", go("/(tabs)/tools"), press("Docker")),

  // Settings pages.
  ...[
    "accounts",
    "security",
    "notifications",
    "privacy",
    "backup",
    "about",
  ].map((id) => scene(`settings-${id}`, go(`Section?id=${id}`))),
  onServer("settings-accounts-server", "Section?id=accounts"),
  scene("settings-look-large", largeText, go("Section?id=appearance")),
  scene("settings-terminal-end", go("TerminalCustomization"), scrollDown),
  scene("settings-search", go("/(tabs)/settings"), () =>
    fill("Search settings", "text"),
  ),
  scene("file-settings", go("FileSettings")),
  scene("local-data", go("LocalData")),
  scene("local-data-export", go("LocalData"), press("Export backup")),
  scene("logs", go("Logs")),
  scene("pin-new", go("Section?id=security"), press("App lock")),
  onServer("two-factor", "TwoFactorAuth"),
  onServer("two-factor-setup", "TwoFactorAuth", press("Enable 2FA")),
  onServer("active-sessions", "ActiveSessions"),
  onServer("api-key-new", "ApiKeys", press("New API key")),
  onServer("sync-end", "Sync", scrollDown),
  onServer("sync-unlink", "Sync", press("Unlink this server")),
  onServer("plugin-settings", "Plugins", press("Hello World", "Settings")),
  scene(
    "link-proxy",
    (ctl) => ctl.linkServer(),
    () => fill("Server address", SHOWCASE_SERVER),
    press("Proxy and client certificate"),
  ),
  scene(
    "link-sign-in",
    async (ctl) => {
      // Makes the made up server answer, with nothing linked.
      await ctl.server();
      ctl.linkServer();
    },
    () => fill("Server address", SHOWCASE_SERVER),
    press("Continue"),
  ),
  scene("share-target", () => requestShowcase("cover", "share")),
  scene("update-required", () => requestShowcase("cover", "update")),

  // Large text on the busiest screens.
  scene("home-large", largeText, go("/(tabs)/home")),
  scene("hosts-large", largeText, go("/(tabs)/hosts")),
  scene("host-editor-large", largeText, editHost),
  scene("files-large", largeText, files),
  scene(
    "terminal-large",
    largeText,
    () => setFirstCommand("fastfetch"),
    session("terminal"),
  ),
];
