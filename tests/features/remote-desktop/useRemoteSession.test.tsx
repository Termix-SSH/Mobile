import { act, renderHook } from "@testing-library/react-native";
import { useRemoteSession } from "@/features/remote-desktop/useRemoteSession";
import type { SessionTabStatus } from "@/core/features/types";
import type { SSHHost } from "@/types";

const mockToken = jest.fn();
jest.mock("@/features/remote-desktop/loadGuacamoleAssets", () => ({
  loadGuacamoleAssets: async () => "/* guacamole */",
}));
jest.mock("@/core/accounts/session", () => {
  const client = {
    getProxy: () => ({ customHeaders: [], basicAuth: null }),
    clientCert: () => null,
    proxyCookies: () => [],
    api: {
      remoteDesktop: {
        getGuacamoleTokenFromHost: (...args: unknown[]) => mockToken(...args),
      },
    },
    remoteDesktopWebSocketUrl: (token: string) => `ws://termix.test/${token}`,
  };
  return { useSessionClient: () => client };
});

async function open() {
  const status: SessionTabStatus[] = [];
  const host = { id: 1, name: "PC", connectionType: "vnc" } as SSHHost;
  const refs = {
    webViewRef: { current: null },
    availableSizeRef: { current: { w: 400, h: 700 } },
  };
  const { result } = await renderHook(() =>
    useRemoteSession({
      host,
      onStatus: (s) => status.push(s),
      pageColor: "#000000",
      ...refs,
    }),
  );
  const page = (payload: object) =>
    act(async () =>
      result.current.handleMessage({
        nativeEvent: { data: JSON.stringify(payload) },
      }),
    );
  return { result, page, last: () => status.at(-1)!.state };
}

beforeEach(() => mockToken.mockReset());

test("a retry that fails is shown as failed, not as reconnecting", async () => {
  mockToken.mockResolvedValueOnce({ token: "a" });
  const { page, last } = await open();
  await page({ type: "state", state: "connected" });
  expect(last()).toBe("connected");

  mockToken.mockRejectedValueOnce(new Error("server gone"));
  await page({ type: "stale" });
  expect(last()).toBe("failed");
});

test("an answer to an older try changes nothing", async () => {
  let late: (value: { token: string }) => void = () => {};
  mockToken.mockReturnValueOnce(new Promise((resolve) => (late = resolve)));
  const { result } = await open();
  mockToken.mockResolvedValueOnce({ token: "new" });
  await act(async () => result.current.reconnect());
  await act(async () => late({ token: "old" }));
  expect(result.current.htmlContent).toContain("ws://termix.test/new");
});
