import {
  parseServerPlugins,
  type ServerPlugin,
} from "@/core/api/compat/server-features";
import { FeatureRegistry } from "@/core/features/registry";
import { pluginLists, unavailableText } from "@/core/plugins/list";
import { registerBuiltInFeatures } from "@/features";
import { community, LIST_26_12, LIST_27_1 } from "../../helpers/plugin-lists";

const registry = new FeatureRegistry();
registerBuiltInFeatures(registry);

const lists = (list: unknown[]) =>
  pluginLists(parseServerPlugins(list), registry, "phone");
const one = (extra: object) => lists([{ ...community, ...extra }]).community[0];

test("built in features are left out, on 27.1 and on 26.12", () => {
  const now = lists(LIST_27_1);
  expect(now.community.map((r) => r.name)).toEqual(["Hello World"]);
  expect(now.frozen.map((r) => r.name)).toEqual([
    "Credential Tools",
    "Operations Center",
    "Services",
    "Session Sharing",
    "Wake-on-LAN",
  ]);
  const before = lists(LIST_26_12);
  expect(before.community.map((r) => r.name)).toEqual(["Hello World"]);
  expect(before.frozen.map((r) => r.name)).toEqual([
    "Credential Tools",
    "Operations Center",
    "Services",
    "Session Sharing",
    "Tailscale",
    "Wake-on-LAN",
  ]);
  expect(pluginLists(null, registry, "phone")).toEqual({
    community: [],
    frozen: [],
  });
});

test("frozen plugins open their own pages", () => {
  const views = Object.fromEntries(
    lists(LIST_26_12).frozen.map((r) => [
      r.plugin.id,
      r.frame?.views.map((v) => v.view) ?? [],
    ]),
  );
  expect(views).toEqual({
    "credential-tools": [],
    // The app has its own list of a host's actions.
    "operations-center": ["operations", "connect-ai"],
    "service-manager": ["service-manager"],
    "session-sharing": ["collab"],
    tailscale: ["tailscale"],
    "wake-on-lan": ["power"],
  });
});

test("rows say their state and what is wrong", () => {
  expect(one({})).toMatchObject({
    state: "on",
    stateLabel: "On",
    problem: null,
  });
  expect(one({ enabled: false, state: "disabled" })).toMatchObject({
    state: "off",
    stateLabel: "Off",
    problem: null,
  });
  expect(one({ state: "failed" })).toMatchObject({
    state: "failed",
    problem: "Not running",
  });
  expect(one({ state: "safe-mode" }).problem).toBe("Safe mode");
  expect(one({ needsUpdate: true }).problem).toBe(
    "Needs an update on the server",
  );
  expect(one({ engine: { api: "^99.0" } }).problem).toBe(
    "Needs a newer version of the app",
  );
  expect(one({ engine: { api: "^1.0" } }).problem).toBe(
    "Needs an update on the server",
  );
  expect(
    one({ contributes: { mobile: { mode: "native", feature: "x" } } }).problem,
  ).toBe("Needs a newer version of the app");
});

test("unavailableText says why a plugin can't open", () => {
  const plugin = (extra: Partial<ServerPlugin>): ServerPlugin => ({
    id: "a",
    active: false,
    ...extra,
  });
  expect(unavailableText(null).title).toBe("Not on this server");
  expect(unavailableText(plugin({})).title).toBe("Turned off on the server");
  expect(
    unavailableText(plugin({ enabled: true, state: "failed" })).title,
  ).toBe("Not running on the server");
  expect(
    unavailableText(plugin({ enabled: true, state: "safe-mode" })).hint,
  ).toMatch(/safe mode/);
  expect(unavailableText(plugin({ active: true })).title).toBe(
    "Nothing to open here",
  );
});
