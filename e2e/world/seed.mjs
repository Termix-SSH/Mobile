// Makes the first user and one SSH host on the test server, set to connect
// through the server. Env: E2E_SERVER_URL (as seen from here),
// E2E_SERVER_SSH_HOST and E2E_SERVER_SSH_PORT (the SSH target as the server
// sees it), E2E_SSH_USER, E2E_SSH_PASSWORD, E2E_PASSWORD.
const env = (name, fallback) => process.env[name] ?? fallback;

const url = env("E2E_SERVER_URL", "http://localhost:8080");
const username = "e2e";
const password = env("E2E_PASSWORD", "Termix-e2e-pass-1");

async function call(method, path, body, token) {
  const res = await fetch(url + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      // The token is only in the body for the apps.
      "User-Agent": "Termix-Mobile/Android",
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body && JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${text}`);
  return text ? JSON.parse(text) : {};
}

async function waitForServer() {
  const until = Date.now() + 180_000;
  for (;;) {
    try {
      if ((await fetch(`${url}/health`)).ok) return;
    } catch {
      // Not up yet.
    }
    if (Date.now() > until) throw new Error(`No server at ${url}`);
    await new Promise((done) => setTimeout(done, 2000));
  }
}

await waitForServer();
try {
  await call("POST", "/users/create", { username, password });
} catch (error) {
  if (!error.message.includes(": 409 ")) throw error;
  console.log(`${url} is already seeded`);
  process.exit(0);
}
const { token } = await call("POST", "/users/login", { username, password });
const host = await call(
  "POST",
  "/host/db/host",
  {
    name: "Server box",
    ip: env("E2E_SERVER_SSH_HOST", "sshd"),
    port: Number(env("E2E_SERVER_SSH_PORT", "22")),
    username: env("E2E_SSH_USER", "pw"),
    authType: "password",
    password: env("E2E_SSH_PASSWORD", "termix-pass"),
    enableSsh: true,
    enableTerminal: true,
    enableFileManager: true,
  },
  token,
);
await call(
  "PUT",
  `/plugins/ssh-terminal/settings/host/${host.id}`,
  { connectFrom: "server" },
  token,
);
console.log(`Seeded ${url} with host ${host.id}`);
