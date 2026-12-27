import { pagesWith, pinnedPages } from "@/screens/shell/pages";
import { closedHostKey, sidebarRows } from "@/screens/shell/sidebar-rows";
import type { ToolDef } from "@/core/features";
import type { SSHHost } from "@/types";

const host = (id: number, name: string, folder?: string) =>
  ({ id, name, ip: `10.0.0.${id}`, folder }) as SSHHost;
const session = (id: string, on: SSHHost, accountId = "a") => ({
  id,
  accountId,
  host: on,
});

const web = host(1, "web", "Work");
const db = host(2, "db", "Work");
const nas = host(3, "nas");
const base = {
  hosts: [web, db, nas],
  folderColors: { Work: "#3574f0" },
  sessions: [] as ReturnType<typeof session>[],
  accountId: "a",
  closed: [] as string[],
};

const names = (rows: ReturnType<typeof sidebarRows>) =>
  rows.map((r) =>
    r.kind === "folder"
      ? `[${r.node.name} ${r.hosts}]`
      : r.kind === "host"
        ? r.host.name
        : `${r.loose ? "loose" : "under"} ${r.session.id}`,
  );
const rowsOf = (patch: Partial<typeof base>) =>
  sidebarRows({ ...base, ...patch }) as ReturnType<typeof sidebarRows>;

test("open sessions sit right under their host, one step deeper", () => {
  const rows = rowsOf({ sessions: [session("s1", web), session("s2", web)] });
  const at = names(rows).indexOf("web");
  expect(names(rows).slice(at, at + 3)).toEqual([
    "web",
    "under s1",
    "under s2",
  ]);
  expect(rows[at + 1].depth).toBe(rows[at].depth + 1);
});

test("folders carry their host count and color", () => {
  const folder = rowsOf({}).find((r) => r.kind === "folder")!;
  expect(folder).toMatchObject({ hosts: 2, node: { color: "#3574f0" } });
});

test("a session stays in sight when its folder is closed", () => {
  const rows = rowsOf({ closed: ["Work"], sessions: [session("s1", web)] });
  expect(names(rows)[0]).toBe("loose s1");
  expect(names(rows)).not.toContain("web");
  expect(names(rows)).toContain("[Work 2]");
});

test("a session of another account never lands on a host with the same id", () => {
  const rows = rowsOf({ sessions: [session("s1", web, "b")] });
  expect(names(rows)[0]).toBe("loose s1");
});

test("a closed host is not mistaken for a folder", () => {
  expect(closedHostKey(1)).toBe("host:1");
  expect(names(rowsOf({ closed: [closedHostKey(1)] }))).toEqual(
    names(rowsOf({})),
  );
});

const tool = (id: string, extra: Partial<ToolDef>) =>
  ({ id, label: id, icon: () => null, ...extra }) as ToolDef;

test("pinned pages keep their order and wait while a feature is off", () => {
  const snippets = tool("snippets", { href: "/tabs/settings/Snippets" });
  const docker = tool("docker", { tabType: "docker" });
  const pinned = ["docker", "home", "snippets"];
  const ids = (tools: ToolDef[]) =>
    pinnedPages(pagesWith(tools), pinned).map((p) => p.id);
  expect(ids([snippets, docker])).toEqual(["docker", "home", "snippets"]);
  expect(ids([snippets])).toEqual(["home", "snippets"]);
});

test("the hosts row is fixed, so it can't be pinned", () => {
  expect(pagesWith([]).map((p) => p.id)).toEqual([
    "home",
    "sessions",
    "tools",
    "settings",
  ]);
});
