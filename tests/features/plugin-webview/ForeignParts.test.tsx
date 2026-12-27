import { act, render } from "@testing-library/react-native";
import { useEffect, type ComponentProps } from "react";
import type { AccountClient } from "@/core/api/AccountClient";
import type { AppMessage, PageMessage } from "@/core/plugins/frame-protocol";
import type { FramePlugin } from "@/core/plugins/webview";
import {
  useForeignParts,
  type PartWebView,
} from "@/features/plugin-webview/ForeignParts";

jest.mock("@/core/plugins/foreign", () => ({
  ...jest.requireActual("@/core/plugins/foreign"),
  mayPlaceForeign: () => true,
  providersFor: (plugins: { id: string }[]) =>
    plugins.filter((p) => p.id === "alerts"),
}));

const frame = { css: false, assetVersion: "v1", locales: [], contributes: {} };
const client = {
  accountId: "s1",
  serverPlugins: [
    { id: "home", name: "Home", frame },
    { id: "alerts", name: "Alerts", frame },
  ],
} as unknown as AccountClient;

let probes: FramePlugin[] = [];
const Probe: PartWebView = ({ plugin }: ComponentProps<PartWebView>) => {
  probes.push(plugin);
  return null;
};

const page: { handle?: (message: PageMessage) => boolean } = {};
const sent: AppMessage[] = [];
const send = (message: AppMessage) => void sent.push(message);
const onShell = () => {};

function Page() {
  const parts = useForeignParts({
    client,
    consumerId: "home",
    send,
    onShell,
    View: Probe,
  });
  useEffect(() => {
    page.handle = parts.handle;
  });
  return parts.layer;
}

const list = (id: string) =>
  page.handle!({
    t: "foreign.call",
    id,
    method: "foreign.list",
    args: [id, "slot", "home.cards"],
  } as PageMessage);

beforeEach(() => {
  probes = [];
  sent.length = 0;
});

// A new plugin object makes the web view load the plugin again.
it("keeps a part's web view as it is when the page draws again", async () => {
  await render(<Page />);
  await act(async () => void list("l1"));
  await act(async () => {
    page.handle!({
      t: "foreign.emit",
      name: "foreign.place",
      data: { views: [] },
    } as PageMessage);
  });
  expect(probes.length).toBeGreaterThan(1);
  expect(new Set(probes).size).toBe(1);
});

it("asks a plugin again after it was too slow to start", async () => {
  jest.useFakeTimers();
  try {
    await render(<Page />);
    await act(async () => void list("l1"));
    await act(async () => void jest.advanceTimersByTime(20_000));
    const items = () =>
      sent.filter((m) => m.t === "foreign.event" && m.name === "foreign.items");
    expect(items()).toHaveLength(1);
    await act(async () => void list("l2"));
    expect(items()).toHaveLength(1);
    await act(async () => void jest.advanceTimersByTime(20_000));
    expect(items()).toHaveLength(2);
  } finally {
    jest.useRealTimers();
  }
});
