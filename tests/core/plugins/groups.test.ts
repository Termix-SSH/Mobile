import fs from "node:fs";
import path from "node:path";
import { parseServerPlugins } from "@/core/api/compat/server-features";
import {
  CORE_FEATURES,
  hasBuiltInFeatures,
  pluginGroup,
} from "@/core/plugins/groups";
import { asAdmin, LIST_26_12, LIST_27_1 } from "../../helpers/plugin-lists";

const lifecycle = path.join(
  __dirname,
  "../../../../Registry/official/lifecycle.json",
);

function groups(list: unknown[]) {
  const out: Record<string, string[]> = {
    builtIn: [],
    community: [],
    frozen: [],
  };
  for (const plugin of parseServerPlugins(list)!) {
    out[pluginGroup(plugin)].push(plugin.id);
  }
  return out;
}

const FROZEN = ["service-manager", "operations-center", "credential-tools"];

test("a 27.1 server says what is built in, the repository tells the rest", () => {
  for (const list of [LIST_27_1, asAdmin(LIST_27_1)]) {
    const out = groups(list);
    expect(out.builtIn).toContain("tailscale");
    expect(out.builtIn).toContain("alerts");
    expect(out.community).toEqual(["hello-world"]);
    expect(out.frozen).toEqual(FROZEN);
  }
});

test("a 26.12 server lists core features as plugins, and they count as built in", () => {
  for (const list of [LIST_26_12, asAdmin(LIST_26_12)]) {
    const out = groups(list);
    expect(out.builtIn).toEqual([
      "alerts",
      "docker",
      "file-manager",
      "host-metrics",
      "homepage",
      "ssh-terminal",
      "sso",
      "sync",
      "tunnels",
      "session-sharing",
      "wake-on-lan",
    ]);
    expect(out.community).toEqual(["hello-world"]);
    // Its device page did not become part of Termix.
    expect(out.frozen).toEqual(["tailscale", ...FROZEN]);
  }
});

test("a frozen plugin somebody took over is a community plugin", () => {
  const [adopted, manual] = parseServerPlugins([
    {
      id: "service-manager",
      tier: "community",
      repository: "https://github.com/Termix-SSH/Plugin-Service-Manager",
    },
    {
      id: "service-manager",
      repository: "https://github.com/someone/services",
    },
  ])!;
  expect(pluginGroup(adopted)).toBe("community");
  expect(pluginGroup(manual)).toBe("community");
});

test("only 27.1 has features built in", () => {
  expect(hasBuiltInFeatures(parseServerPlugins(LIST_27_1))).toBe(true);
  expect(hasBuiltInFeatures(parseServerPlugins(LIST_26_12))).toBe(false);
  expect(hasBuiltInFeatures(null)).toBe(false);
});

// Only runs inside the Termix workspace, where the registry repo sits next to the app.
const inWorkspace = fs.existsSync(lifecycle) ? test : test.skip;

inWorkspace("the built in features match the registry's list", () => {
  const { builtIn } = JSON.parse(fs.readFileSync(lifecycle, "utf8")) as {
    builtIn: Record<string, string[]>;
  };
  expect([...CORE_FEATURES].sort()).toEqual(
    Object.values(builtIn).flat().sort(),
  );
});
