/** `GET /plugins` answers the way a 27.1 and a 26.12 server send them. */

const team = (name: string) => `https://github.com/Termix-SSH/Plugin-${name}`;

const running = {
  enabled: true,
  state: "active",
  runsOnServer: true,
  dependencies: {},
  locales: ["en"],
};

const paged = { frontend: true, css: true, assetVersion: "a1" };

export const tailscale = {
  ...running,
  ...paged,
  id: "tailscale",
  name: "Tailscale",
  version: "1.3.1",
  icon: "Network",
  engine: { termix: ">=26.11.2-0", api: "^2.0.0" },
  repository: team("Tailscale"),
  contributes: {
    panels: [{ id: "tailscale", titleKey: "nav.tailscale", icon: "Radar" }],
  },
};

export const sessionSharing = {
  ...running,
  ...paged,
  id: "session-sharing",
  name: "Session Sharing",
  version: "1.2.3",
  icon: "Presentation",
  engine: { termix: ">=26.11.2-0", api: "^2.7.0" },
  repository: team("Session-Sharing"),
  contributes: {
    tabs: [{ id: "collab", titleKey: "nav.collab", openFrom: ["rail"] }],
  },
};

export const wakeOnLan = {
  ...running,
  ...paged,
  id: "wake-on-lan",
  name: "Wake-on-LAN",
  version: "1.4.1",
  icon: "Zap",
  engine: { termix: ">=26.11.2-0", api: "^2.0.0" },
  repository: team("Wake-On-Lan"),
  contributes: {
    tabs: [{ id: "power", titleKey: "tab.title", openFrom: ["rail"] }],
    settings: {
      host: {
        enableKey: "enablePower",
        editorGroup: "top",
        fields: [
          { key: "macAddress", type: "string", requires: "enablePower" },
        ],
      },
    },
  },
};

export const serviceManager = {
  ...running,
  ...paged,
  id: "service-manager",
  name: "Services",
  version: "1.1.3",
  icon: "ServerCog",
  engine: { termix: ">=26.11.2-0", api: "^2.0.0" },
  repository: team("Service-Manager"),
  contributes: {
    tabs: [
      {
        id: "service-manager",
        titleKey: "tab.title",
        openFrom: ["host-context-menu", "palette"],
      },
    ],
    settings: {
      host: {
        enableKey: "enableServices",
        enableDefault: false,
        editorGroup: "ssh",
        fields: [],
      },
    },
  },
};

export const operationsCenter = {
  ...running,
  ...paged,
  id: "operations-center",
  name: "Operations Center",
  version: "1.2.1",
  engine: { termix: ">=26.12.1-0", api: "^2.7.0" },
  repository: team("Operations-Center"),
  contributes: {
    tabs: [
      { id: "operations", titleKey: "tab.title", openFrom: ["rail"] },
      { id: "connect-ai", titleKey: "connect.title", openFrom: ["rail"] },
      {
        id: "host",
        titleKey: "host.title",
        openFrom: ["host-context-menu"],
      },
    ],
  },
};

/** No pages: only HTTP routes and actions. */
export const credentialTools = {
  ...running,
  ...paged,
  id: "credential-tools",
  name: "Credential Tools",
  version: "1.3.0",
  engine: { termix: ">=26.11.2-0", api: "^2.0.0" },
  repository: team("Credential-Tools"),
  contributes: {},
};

const frozen = [
  tailscale,
  sessionSharing,
  wakeOnLan,
  serviceManager,
  operationsCenter,
  credentialTools,
];

export const community = {
  ...running,
  ...paged,
  id: "hello-world",
  name: "Hello World",
  version: "0.3.0",
  icon: "Hand",
  engine: { api: "^2.0.0" },
  repository: "https://github.com/someone/hello-world",
  contributes: {
    tabs: [{ id: "hello", titleKey: "nav.hello", openFrom: ["rail"] }],
    mobile: { mode: "webview" },
    settings: { user: [{ key: "greeting", type: "string" }] },
  },
};

const CORE = [
  "docker",
  "file-manager",
  "host-metrics",
  "homepage",
  "ssh-terminal",
  "sso",
  "sync",
  "tunnels",
];

/** 27.1: features are built in, Tailscale is only the SSH login. */
export const LIST_27_1: Record<string, unknown>[] = [
  ...["tailscale", ...CORE.filter((id) => id !== "homepage")].map((id) => ({
    ...running,
    id,
    name: id,
    version: "27.1.0",
    engine: {},
    frontend: true,
    css: false,
    assetVersion: null,
    builtIn: true,
    contributes: { tabs: [{ id, titleKey: "t", openFrom: ["rail"] }] },
  })),
  {
    ...running,
    ...paged,
    id: "alerts",
    name: "Alerts",
    version: "27.1.0",
    engine: {},
    builtIn: true,
    contributes: {
      tabs: [{ id: "alerts", titleKey: "t", openFrom: ["rail"] }],
    },
  },
  community,
  ...frozen.filter((p) => p !== tailscale),
];

/** 26.12: every feature is a plugin, and nothing says built in. */
export const LIST_26_12: Record<string, unknown>[] = [
  ...["alerts", ...CORE].map((id) => ({
    ...running,
    ...paged,
    id,
    name: id,
    version: "2.1.0",
    engine: { api: "^2.0.0" },
    repository: team(id),
    contributes: { tabs: [{ id, titleKey: "t", openFrom: ["rail"] }] },
  })),
  community,
  ...frozen,
];

/** What an admin gets on top. */
export function asAdmin(
  list: Record<string, unknown>[],
): Record<string, unknown>[] {
  return list.map((p) => ({
    ...p,
    tier: p.builtIn
      ? "bundled"
      : p.id === community.id
        ? "community"
        : "official",
    source: p.builtIn ? "builtin" : "registry",
    registryId: p.builtIn ? null : "official",
    lastError: null,
  }));
}
