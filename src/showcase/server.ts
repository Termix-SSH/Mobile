import axios, {
  type AxiosAdapter,
  type InternalAxiosRequestConfig,
} from "axios";
import { accounts } from "@/core/accounts";
import { LOCAL_ACCOUNT_ID } from "@/core/accounts/types";
import { repositoriesFor } from "@/core/data/repositories";

/**
 * A linked server for the screenshots that need one. It only exists in the
 * showcase build and answers from here, so nothing goes over the network.
 */
export const SHOWCASE_SERVER = "https://termix.example.com";

const running = {
  enabled: true,
  state: "active",
  runsOnServer: true,
  dependencies: {},
  locales: ["en"],
};

/** What Termix 27.1 has built in, as it lists it. */
const BUILT_IN = [
  "alerts",
  "docker",
  "file-manager",
  "host-metrics",
  "host-status",
  "remote-desktop",
  "snippets",
  "ssh-terminal",
  "sso",
  "sync",
  "totp",
  "tunnels",
].map((id) => ({
  ...running,
  id,
  name: id,
  version: "27.1.0",
  tier: "official",
  builtIn: true,
  contributes: {},
}));

const PLUGINS = [
  ...BUILT_IN,
  {
    ...running,
    id: "hello-world",
    name: "Hello World",
    version: "0.3.0",
    tier: "community",
    repository: "https://github.com/someone/termix-hello-world",
    contributes: {
      settings: {
        admin: [
          { key: "greeting", type: "string", default: "Hello" },
          { key: "showOnHome", type: "boolean", default: true },
          { key: "maxVisitors", type: "number", default: 20, min: 1 },
        ],
      },
    },
  },
  {
    ...running,
    id: "workspaces",
    name: "Workspaces",
    version: "1.3.1",
    tier: "official",
    repository: "https://github.com/Termix-SSH/Plugin-Workspaces",
    contributes: {},
  },
  {
    ...running,
    enabled: false,
    state: "disabled",
    id: "wake-on-lan",
    name: "Wake-on-LAN",
    version: "1.4.1",
    tier: "official",
    repository: "https://github.com/Termix-SSH/Plugin-Wake-On-Lan",
    contributes: {},
  },
];

const daysAgo = (days: number) =>
  new Date(Date.now() - days * 86_400_000).toISOString();

function apiKeys() {
  const key = (id: string, name: string, used: number | null) => ({
    id,
    name,
    userId: "u1",
    username: "admin",
    tokenPrefix: "tmx_3f9a",
    createdAt: daysAgo(40),
    expiresAt: null,
    lastUsedAt: used === null ? null : daysAgo(used),
    isActive: true,
  });
  return { apiKeys: [key("k1", "Backup script", 1), key("k2", "CI", null)] };
}

function sessions() {
  const session = (id: string, deviceType: string, deviceInfo: string) => ({
    id,
    userId: "u1",
    username: "admin",
    deviceType,
    deviceInfo,
    createdAt: daysAgo(12),
    expiresAt: daysAgo(-18),
    lastActiveAt: daysAgo(0),
  });
  return {
    sessions: [
      session("s1", "mobile", "Termix Mobile on Pixel 10"),
      session("s2", "desktop", "Termix Desktop on Windows 11"),
      session("s3", "web", "Firefox on Linux"),
    ],
  };
}

const access = (id: number, name: string, role: boolean, level: string) => ({
  id,
  targetType: role ? "role" : "user",
  userId: role ? null : `u${id}`,
  roleId: role ? id : null,
  username: role ? null : name,
  roleName: role ? name.toLowerCase() : null,
  roleDisplayName: role ? name : null,
  grantedBy: "u1",
  grantedByUsername: "admin",
  permissionLevel: level,
  expiresAt: role ? daysAgo(-7) : null,
  createdAt: daysAgo(3),
});

/** What the server answers, by path. */
export function showcaseReply(path: string): unknown {
  if (/^\/rbac\/host\/\d+\/access$/.test(path)) {
    return {
      isOwner: true,
      accessList: [
        access(2, "sam", false, "edit"),
        access(3, "Operators", true, "connect"),
      ],
    };
  }
  if (/^\/plugins\/[^/]+\/settings\//.test(path)) return { values: {} };
  switch (path) {
    case "/users/sessions":
      return sessions();
    case "/plugin-api/totp/setup":
      return { secret: "JBSW Y3DP EHPK 3PXP", qr_code: QR };
    case "/rbac/roles":
      return {
        roles: [{ id: 3, name: "operators", displayName: "Operators" }],
      };
    case "/plugins":
      return PLUGINS;
    case "/plugins/registry":
      return [];
    case "/users/me":
      return { userId: "u1", username: "admin", is_admin: true };
    case "/users/list":
      return {
        users: [
          { userId: "u1", username: "admin", is_admin: true },
          { userId: "u2", username: "sam", is_admin: false },
          { userId: "u4", username: "robin", is_admin: false },
        ],
      };
    case "/users/api-keys":
      return apiKeys();
    case "/users/db-health":
      return { status: "ok" };
    case "/dashboard/uptime":
      return { uptimeMs: 1_058_400_000, formatted: "12d 6h" };
    case "/users/auth/methods":
      return {
        methods: [
          { id: "password", kind: "password" },
          {
            id: "sso",
            kind: "redirect",
            instances: [{ id: "1", label: "Authentik" }],
          },
        ],
      };
    case "/users/setup-required":
      return { setup_required: false };
    case "/users/registration-allowed":
      return { allowed: true };
    case "/version":
      return { localVersion: "27.1.0", status: "up_to_date" };
    case "/sync/v2/info":
      return { termix: true, protocol: 1, version: "27.1.0" };
    case "/sync/v2/changes":
      return { changes: [], nextCursor: 0, hasMore: false, entityTypes: [] };
    case "/sync/v2/push":
      return { results: [] };
    case "/sync/v2/session/refresh":
      return { token: null };
    default:
      return null;
  }
}

/** A made up code, so the two factor page has one to draw. */
const QR =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAK4AAACuAQAAAACHdwtDAAAA/UlEQVR42u2XUQrEIAxEAx6gR/LqHskDCNnMRKV099tZ2JUS7Es/gknG1Pzjst/G3WIVbwPW8WJVhGsEVPjEPq0KR0QRYOl1xKZbUWP3Zt+BaV2LmbRWbqkTYRZyZOzyeB71fRTvlVX81vPncMdpjQvNHYXMvQwng8akU4XzkKJk6IdHhaOlVoCZNxleb6jfiDH9GtxQQbyIoHlXcx0ebOjdT/OozmNoLcUGqWNvqXBq7RS8tptbg+Ex6m7NTzR4XQKsYi2eF+PSmLCuwpxWUvNg11ApwllEHF7GLUAFbpwrbSqfCCNpmG1t9lNX4fnzgYuIMjPL5zz+/40+1wt3dZKAWcArPgAAAABJRU5ErkJggg==";

/** The path of a request to the made up server, null for any other address. */
export function showcasePath(url: string): string | null {
  if (!url.startsWith(`${SHOWCASE_SERVER}/`)) return null;
  return url.slice(SHOWCASE_SERVER.length).split("?")[0];
}

let installed = false;

function install(): void {
  if (installed) return;
  installed = true;
  const real = axios.getAdapter(axios.defaults.adapter);
  const fake: AxiosAdapter = async (config: InternalAxiosRequestConfig) => {
    const url = `${config.baseURL ?? ""}${config.url ?? ""}`;
    const path = showcasePath(url);
    if (path === null) return real(config);
    const data = showcaseReply(path.replace(/^\/ssh(?=\/)/, ""));
    const status = data === null ? 404 : 200;
    const response = {
      data,
      status,
      statusText: String(status),
      headers: { "content-type": "application/json" },
      config,
      request: { responseURL: url },
    };
    if (status === 404) {
      throw new axios.AxiosError(
        "HTTP 404",
        "ERR_BAD_REQUEST",
        config,
        response.request,
        response,
      );
    }
    return response;
  };
  // Has to be in place before the account makes its client.
  axios.defaults.adapter = fake;
  // Signing in asks with fetch.
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    const url = String(input instanceof Request ? input.url : input);
    const path = showcasePath(url);
    if (path === null) return realFetch(input, init);
    const data = showcaseReply(path);
    return new Response(JSON.stringify(data), {
      status: data === null ? 404 : 200,
      headers: { "content-type": "application/json" },
    });
  };
}

/** A host on the server, for the pages that only a server host has. */
export async function showcaseServerHost(accountId: string): Promise<number> {
  const account = accounts.find(accountId);
  if (!account) throw new Error("No showcase server");
  const repos = repositoriesFor(account, accounts.client(accountId));
  const host = await repos.hosts.create({
    name: "web-01",
    ip: "10.20.1.11",
    port: 22,
    username: "admin",
    authType: "password",
    password: "showcase",
    folder: "Prod / Web",
    enableTerminal: true,
  });
  return host.id;
}

/** Links the server and makes it the active account. */
export async function linkShowcaseServer(): Promise<string> {
  install();
  await removeShowcaseServer();
  const account = await accounts.add(SHOWCASE_SERVER);
  const client = accounts.client(account.id);
  if (!client) throw new Error("No showcase server");
  await client.load();
  await client.storage.data.set("apiGeneration", "plugin");
  client.apiGeneration = "plugin";
  await client.setToken("showcase");
  await client.refreshEnabledPlugins();
  await accounts.update(account.id, {
    serverName: "Homelab",
    serverVersion: "27.1.0",
    username: "admin",
    remoteUserId: "u1",
    isAdmin: true,
    status: "idle",
    lastSyncAt: daysAgo(0),
    options: { sync: true },
  });
  await accounts.setActive(account.id);
  return account.id;
}

/** Takes it away again, so the next screenshot starts on This device. */
export async function removeShowcaseServer(): Promise<void> {
  await accounts.init();
  const old = accounts
    .list()
    .filter((a) => a.kind === "server" && a.serverUrl === SHOWCASE_SERVER);
  if (old.length === 0) return;
  await accounts.setActive(LOCAL_ACCOUNT_ID);
  for (const account of old) await accounts.remove(account.id);
}
