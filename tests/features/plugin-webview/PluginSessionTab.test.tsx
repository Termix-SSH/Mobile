import { render } from "@testing-library/react-native";
import { SessionAccountProvider } from "@/core/accounts/session";
import type { FramePlugin } from "@/core/plugins/webview";
import { PluginSessionTab } from "@/features/plugin-webview/PluginSessionTab";
import type { SessionTabProps } from "@/core/features/types";

jest.mock("@/core/accounts", () => ({
  useActiveClient: () => ({ accountId: "active" }),
  useClient: (id: string | null) => (id ? { accountId: id } : null),
}));
jest.mock("@/contexts/TerminalSessionsContext", () => ({
  useTerminalSessions: () => ({ navigateToSessions: jest.fn() }),
}));
jest.mock("@/features/plugin-webview/shell", () => ({
  handleShellCall: jest.fn(),
}));
const mockClients: string[] = [];
jest.mock("@/features/plugin-webview/PluginWebView", () => ({
  PluginWebView: ({ client }: { client: { accountId: string } }) => {
    mockClients.push(client.accountId);
    return null;
  },
}));

const plugin = {
  id: "alerts",
  name: "Alerts",
  views: [],
} as unknown as FramePlugin;

it("stays on the server that opened it after an account switch", async () => {
  await render(
    <SessionAccountProvider accountId="opened">
      <PluginSessionTab
        {...({
          session: { host: { id: 1, serverId: 7 } },
          isVisible: true,
          onClose: jest.fn(),
        } as unknown as SessionTabProps)}
        plugin={plugin}
        view="alerts"
      />
    </SessionAccountProvider>,
  );
  expect(new Set(mockClients)).toEqual(new Set(["opened"]));
});
