import axios, {
  type AxiosAdapter,
  type InternalAxiosRequestConfig,
} from "axios";
import { accounts } from "@/core/accounts";
import { LOCAL_ACCOUNT_ID } from "@/core/accounts/types";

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

const PLUGINS = [
  {
    ...running,
    id: "hello-world",
    name: "Hello World",
    version: "0.3.0",
    tier: "community",
    repository: "https://github.com/someone/termix-hello-world",
    contributes: {},
  },
  {
    ...running,
    id: "tailscale",
    name: "Tailscale",
    version: "1.3.1",
    tier: "official",
    repository: "https://github.com/Termix-SSH/Plugin-Tailscale",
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

/** What the server answers, by path. */
export function showcaseReply(path: string): unknown {
  switch (path) {
    case "/plugins":
      return PLUGINS;
    case "/plugins/registry":
      return [];
    case "/users/me":
      return { userId: "u1", username: "admin", is_admin: true };
    case "/users/list":
      return { users: [{ userId: "u1", username: "admin", is_admin: true }] };
    case "/users/api-keys":
      return apiKeys();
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

let installed = false;

function install(): void {
  if (installed) return;
  installed = true;
  const real = axios.getAdapter(axios.defaults.adapter);
  const fake: AxiosAdapter = async (config: InternalAxiosRequestConfig) => {
    const url = `${config.baseURL ?? ""}${config.url ?? ""}`;
    if (!url.startsWith(SHOWCASE_SERVER)) return real(config);
    const path = url.slice(SHOWCASE_SERVER.length).split("?")[0];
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
