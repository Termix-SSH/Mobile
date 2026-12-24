// Runs the Maestro flows on a booted emulator or simulator and checks what each
// one left behind. A flow that fails is tried once more.
//   node e2e/run.mjs --platform android|ios [--app path] [--flow name]
import { spawn, spawnSync } from "node:child_process";
import {
  appendFileSync,
  mkdirSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { flows } from "./checks.mjs";
import { android, ios } from "./devices.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const arg = (name) => {
  const at = process.argv.indexOf(`--${name}`);
  return at > 0 ? process.argv[at + 1] : undefined;
};

const platform = arg("platform");
if (platform !== "android" && platform !== "ios") {
  console.error("Say --platform android or --platform ios");
  process.exit(2);
}
const device = platform === "android" ? android() : ios();
const phone = platform === "android" ? "10.0.2.2" : "127.0.0.1";
const out = path.resolve(arg("out") ?? path.join(here, "artifacts"));
const only = arg("flow");
if (only && !flows[only]) {
  console.error(`No flow called ${only}`);
  process.exit(2);
}

// The SSH target is a container on Linux and this machine on macOS.
if (platform === "android") {
  process.env.E2E_TARGET_SHELL ??= "docker exec termix-e2e-sshd-1 sh -c";
}

const env = {
  SSH_HOST: process.env.E2E_SSH_HOST ?? phone,
  SSH_PORT: process.env.E2E_SSH_PORT ?? "2222",
  SSH_USER: process.env.E2E_SSH_USER ?? "pw",
  // A throwaway login that only exists on the test target.
  SSH_PASSWORD: process.env.E2E_SSH_PASSWORD ?? "termix-pass",
  SERVER_URL:
    process.env.E2E_PHONE_SERVER_URL ??
    `http://${phone}:${platform === "android" ? 8080 : 30001}`,
  SERVER_USER: "e2e",
  SERVER_PASSWORD: process.env.E2E_PASSWORD ?? "Termix-e2e-pass-1",
};

function maestro(flow, dir) {
  const args = [
    "test",
    "--test-output-dir",
    dir,
    "--debug-output",
    path.join(dir, "debug"),
    "--flatten-debug-output",
    ...Object.entries(env).flatMap(([k, v]) => ["-e", `${k}=${v}`]),
    path.join(here, "flows", `${flow}.yaml`),
  ];
  const result = spawnSync(process.env.MAESTRO ?? "maestro", args, {
    stdio: "inherit",
    timeout: 8 * 60 * 1000,
    env: {
      ...process.env,
      MAESTRO_CLI_NO_ANALYTICS: "1",
      MAESTRO_CLI_ANALYSIS_NOTIFICATION_DISABLED: "true",
    },
  });
  return result.status === 0;
}

function attempt(flow, number) {
  const dir = path.join(out, flow, String(number));
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const { before, after } = flows[flow];
  try {
    device.reset();
    before?.(device);
    device.clearLogs();
    if (!maestro(flow, dir)) throw new Error("The flow did not finish");
    after?.(device, dir);
    return true;
  } catch (error) {
    console.error(`${flow}, try ${number}: ${error.message}`);
    writeFileSync(path.join(dir, "failure.txt"), `${error.message}\n`);
    device.saveState(dir);
    return false;
  }
}

const app = arg("app");
device.prepare(app && path.resolve(app));

const vnc = spawn(
  process.execPath,
  [path.join(here, "world", "vnc-server.mjs")],
  { stdio: "inherit" },
);

const results = [];
try {
  for (const flow of only ? [only] : Object.keys(flows)) {
    const started = Date.now();
    let result = "failed";
    if (attempt(flow, 1)) result = "passed";
    else if (attempt(flow, 2)) result = "flaky";
    const seconds = Math.round((Date.now() - started) / 1000);
    results.push({ flow, result, seconds });
  }
} finally {
  vnc.kill();
}

const table = [
  `### End to end, ${platform}`,
  "",
  "| Flow | Result | Seconds |",
  "| --- | --- | --- |",
  ...results.map((r) => `| ${r.flow} | ${r.result} | ${r.seconds} |`),
  "",
].join("\n");
console.log(`\n${table}`);
if (process.env.GITHUB_STEP_SUMMARY) {
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, table);
}
for (const r of results.filter((r) => r.result === "flaky")) {
  console.log(`::warning::Flow ${r.flow} passed only on the second try`);
}
if (process.env.GITHUB_OUTPUT) {
  const flaky = results.some((r) => r.result === "flaky");
  appendFileSync(process.env.GITHUB_OUTPUT, `flaky=${flaky}\n`);
}
// A run with nothing recorded is not a pass.
const ran = readdirSync(out).length > 0;
process.exit(ran && results.every((r) => r.result !== "failed") ? 0 : 1);
