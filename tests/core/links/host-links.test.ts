import { readHostCode } from "@/core/links/host-code";
import { requestHostForm, takeHostForm } from "@/core/links/host-form";
import { hostLinkDraft, parseHostLink } from "@/core/links/host-link";
import {
  findSessionHost,
  parseSessionLink,
  sessionTarget,
} from "@/core/links/session-link";
import { encodeHostShare } from "@/core/hosts/transfer/share";
import { redirectSystemPath } from "../../../app/+native-intent";

const DATA =
  "v=1&name=Web+%26+db+%231&address=10.0.0.5&port=2222&protocol=ssh&user=deploy&tag=prod&tag=eu+west";
const LINK = {
  name: "Web & db #1",
  address: "10.0.0.5",
  port: 2222,
  protocol: "ssh",
  username: "deploy",
  tags: ["prod", "eu west"],
};

describe("ssh, rdp and vnc links", () => {
  test.each([
    ["ssh://box", { protocol: "ssh", address: "box", username: "" }],
    [
      "SSH://root@10.0.0.5:2222/",
      { protocol: "ssh", address: "10.0.0.5", port: 2222, username: "root" },
    ],
    [
      "ssh://root@[fe80::1%25eth0]:22",
      {
        protocol: "ssh",
        address: "fe80::1%eth0",
        port: 22,
        username: "root",
      },
    ],
    ["vnc://desk:", { protocol: "vnc", address: "desk", username: "" }],
    [
      "rdp://LAB%5Cluke@win.lan/?x=1#y",
      { protocol: "rdp", address: "win.lan", username: "LAB\\luke" },
    ],
  ])("reads %s", (url, link) => {
    expect(parseSessionLink(url)).toEqual(link);
  });

  test("a password and connection options never come along", () => {
    const link = parseSessionLink("ssh://root;x=1:hunter2@box:22");
    expect(link).toEqual({
      protocol: "ssh",
      address: "box",
      port: 22,
      username: "root",
    });
    expect(
      JSON.stringify(readHostCode("ssh://root:hunter2@box")),
    ).not.toContain("hunter2");
  });

  test.each([
    "ssh:box",
    "ssh://",
    "ssh:///x",
    "ssh://root@",
    "ssh://a@b@c",
    "ssh://-oProxyCommand=x",
    "ssh://-v",
    "ssh://-l@box",
    "ssh://box%20;rm",
    "ssh://bo x",
    "ssh://box;rm",
    "ssh://box:0",
    "ssh://box:70000",
    "ssh://box:2a",
    "ssh://fe80::1",
    "ssh://a%0Ab@box",
    "ssh://a%E2%80%AEb@box",
    "ssh://a%zz@box",
    "telnet://box",
    "https://box",
    `ssh://${"a".repeat(256)}`,
    `ssh://box/${"a".repeat(2000)}`,
  ])("refuses %s", (url) => {
    expect(parseSessionLink(url)).toBeNull();
  });

  const hosts = [
    { id: 1, ip: "Box.lan", port: 22, username: "root" },
    { id: 2, ip: "box.lan", port: 2222, username: "root" },
    {
      id: 3,
      ip: "win.lan",
      port: 22,
      enableSsh: false,
      enableRdp: true,
      rdpUser: "luke",
    },
    { id: 4, ip: "[::1]", port: 22, username: "me" },
  ] as any[];
  test.each([
    ["ssh://box.lan", 1],
    ["ssh://root@box.lan:22", 1],
    ["ssh://box.lan:2222", 2],
    ["ssh://other@box.lan", undefined],
    ["ssh://box.lan:23", undefined],
    ["ssh://win.lan", undefined],
    ["rdp://win.lan", 3],
    ["rdp://luke@win.lan:3389", 3],
    ["vnc://win.lan", undefined],
    ["ssh://[::1]", 4],
  ])("%s means host %s", (url, id) => {
    expect(findSessionHost(hosts, parseSessionLink(url)!)?.id).toBe(id);
  });

  test("the question names where it goes, port included", () => {
    expect(sessionTarget(parseSessionLink("ssh://me@[::1]")!)).toBe(
      "me@[::1]:22",
    );
    expect(sessionTarget(parseSessionLink("vnc://desk")!)).toBe("desk:5900");
  });
});

describe("add host links", () => {
  test("reads the app link and the web link alike", () => {
    expect(parseHostLink(`termix://add-host#${DATA}`)).toEqual(LINK);
    expect(
      parseHostLink(`https://termix.example/base/#add-host&${DATA}`),
    ).toEqual(LINK);
  });

  test.each([
    "https://example.com/#add-hos&v=1&address=a",
    "https://example.com/?address=a&v=1",
    "termix://host/4",
    "termix://add-host#address=a",
    "termix://add-host#v=2&address=a",
    "termix://add-host#v=1",
    "termix://add-host#v=1&address=a%20b",
    "termix://add-host#v=1&address=a%3Brm",
    "termix://add-host#v=1&address=a&port=0",
    "termix://add-host#v=1&address=a&port=70000",
    "termix://add-host#v=1&address=a&port=2.5",
    "termix://add-host#v=1&address=a&user=x%0Ay",
    "termix://add-host#v=1&address=a&name=x%E2%80%AEy",
    "termix://add-host#v=1&address=a&protocol=S%20H",
    `termix://add-host#v=1&address=${"a".repeat(300)}`,
    `termix://add-host#v=1&address=a&x=${"a".repeat(3000)}`,
  ])("refuses %s", (raw) => {
    expect(parseHostLink(raw)).toBeNull();
    expect(readHostCode(raw)).toBeNull();
  });

  test("ignores what it does not know, secrets included", () => {
    const draft = readHostCode(
      "termix://add-host#v=1&address=a&password=x&key=y&tag=t&tag=t",
    );
    expect(draft).toEqual({
      name: "",
      ip: "a",
      port: undefined,
      username: "",
      tags: ["t"],
    });
  });

  test("fills the form of the protocol, and only its port", () => {
    const base = { ...LINK, port: 3390, username: "luke" };
    expect(hostLinkDraft({ ...base, protocol: "rdp" })).toMatchObject({
      enableSsh: false,
      enableRdp: true,
      rdpPort: 3390,
      rdpUser: "luke",
    });
    expect(hostLinkDraft({ ...base, protocol: "vnc" })).toMatchObject({
      vncPort: 3390,
      vncUser: "luke",
    });
    expect(hostLinkDraft({ ...base, protocol: "telnet" })).toMatchObject({
      telnetPort: 3390,
      telnetUser: "luke",
    });
    expect(hostLinkDraft({ ...base, protocol: "smb" })).toMatchObject({
      enableSmb: true,
      enableFtp: false,
      pluginSettings: { "file-manager": { smbPort: 3390 } },
      protocolAuth: { smb: { username: "luke" } },
    });
    const unknown = hostLinkDraft({ ...base, protocol: "moonlight" });
    expect(unknown.port).toBeUndefined();
    expect(unknown.ip).toBe("10.0.0.5");
  });

  test("a host another phone shares fills the form too, checked", () => {
    const host = { name: "nas", ip: "nas.lan", port: 22, username: "me" };
    expect(readHostCode(encodeHostShare(host as any))).toMatchObject(host);
    for (const bad of [{ ip: "a;rm" }, { name: "x\u202ey" }]) {
      expect(
        readHostCode(encodeHostShare({ ...host, ...bad } as any)),
      ).toBeNull();
    }
    expect(readHostCode("hello there")).toBeNull();
  });

  test("a form request is handed out once", () => {
    const request = { form: "add" as const, draft: { ip: "a" } };
    requestHostForm(request);
    expect(takeHostForm()).toBe(request);
    expect(takeHostForm()).toBeNull();
  });
});

test("the router leaves these links alone", () => {
  for (const path of ["ssh://box", "RDP://box", "termix://add-host#v=1"]) {
    expect(redirectSystemPath({ path, initial: true })).toBe("/");
    expect(redirectSystemPath({ path, initial: false })).toBeNull();
  }
  const own = "termix-mobile://open?hostId=1";
  expect(redirectSystemPath({ path: own, initial: false })).toBe(own);
});
