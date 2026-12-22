import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { accounts } from "@/core/accounts";
import { registerBuiltInFeatures } from "@/features";
import Plugins from "@/screens/settings/Plugins";
import { fakeServer, resetStorage } from "../../helpers/http";
import { asAdmin, LIST_26_12, LIST_27_1 } from "../../helpers/plugin-lists";
import { phoneWindow } from "../../helpers/window";

const mockPush = jest.fn();

jest.mock("@/contexts/ThemeContext", () => ({
  useThemeColor: () => () => "#000000",
}));
jest.mock("react-native-safe-area-context", () => ({
  ...jest.requireActual("react-native-safe-area-context"),
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: (...a: unknown[]) => mockPush(...a),
    back: jest.fn(),
  }),
  usePathname: () => "/",
}));

const MANAGED = /turned on or off in the web app/;

beforeAll(() => registerBuiltInFeatures());

beforeEach(phoneWindow);
beforeEach(async () => {
  mockPush.mockClear();
  await resetStorage();
});

afterEach(async () => {
  await accounts.setActive("local");
  for (const a of accounts.list()) {
    if (a.kind === "server") await accounts.remove(a.id);
  }
});

let asked: string[] = [];

/** Links a server for each list, the first one active. */
async function link(
  lists: Record<string, unknown[]>,
  registry: unknown = null,
) {
  asked = [];
  fakeServer((req) => {
    const url = new URL(req.url);
    asked.push(url.pathname);
    if (url.pathname === "/plugins/public-manifest") return { data: {} };
    if (url.pathname === "/plugins/registry") {
      return registry ? { data: registry } : { status: 403, data: {} };
    }
    if (url.pathname === "/plugins") {
      return { data: lists[url.hostname.split(".")[0]] };
    }
    return { data: {} };
  });
  const ids: string[] = [];
  for (const name of Object.keys(lists)) {
    const account = await accounts.add(`https://${name}.example`);
    await accounts.update(account.id, { serverName: name });
    await accounts.client(account.id)!.refreshServerApi();
    ids.push(account.id);
  }
  await accounts.setActive(ids[0]);
  return ids;
}

test("with no server, plugins come from one", async () => {
  await render(<Plugins />);
  expect(screen.getByText("No server linked")).toBeTruthy();
  expect(screen.getByText(/come from a Termix server/)).toBeTruthy();
  expect(screen.queryByText("Community")).toBeNull();
});

test("27.1 lists community and frozen plugins and hides what is built in", async () => {
  await link({ home: LIST_27_1 });
  await render(<Plugins />);
  expect(screen.getByText(MANAGED)).toBeTruthy();
  expect(screen.getByText("Community")).toBeTruthy();
  expect(screen.getByText("Hello World")).toBeTruthy();
  expect(screen.getByText("0.3.0")).toBeTruthy();
  expect(screen.getByText("No longer maintained")).toBeTruthy();
  expect(screen.getByText("Session Sharing")).toBeTruthy();
  expect(screen.queryByText("Docker")).toBeNull();
  expect(screen.queryByText("SSH Terminal")).toBeNull();
  for (const action of ["Install", "Update", "Remove", "Turn off", "Turn on"]) {
    expect(screen.queryByText(action)).toBeNull();
  }
});

test("26.12 hides the plugins that are now part of Termix", async () => {
  await link({ home: LIST_26_12 });
  await render(<Plugins />);
  expect(screen.getByText("Hello World")).toBeTruthy();
  expect(screen.getByText("Tailscale")).toBeTruthy();
  expect(screen.getByText("Session Sharing")).toBeTruthy();
  expect(screen.queryByText("Docker")).toBeNull();
  expect(screen.queryByText("SSH Terminal")).toBeNull();
});

test("a plugin opens its page and its settings", async () => {
  const [id] = await link({ home: LIST_27_1 });
  await render(<Plugins />);
  await fireEvent.press(screen.getByText("Hello World"));
  await fireEvent.press(screen.getByText("Open"));
  expect(mockPush).toHaveBeenLastCalledWith({
    pathname: "/tabs/plugins/[pluginId]",
    params: { pluginId: "hello-world", account: id, view: "hello" },
  });

  await fireEvent.press(screen.getByText("Hello World"));
  await fireEvent.press(screen.getByText("Settings"));
  expect(mockPush).toHaveBeenLastCalledWith({
    pathname: "/tabs/plugins/[pluginId]",
    params: { pluginId: "hello-world", account: id, settings: "1" },
  });
});

test("problems show on the row and in the plugin", async () => {
  const change = (id: string, extra: object) =>
    LIST_27_1.map((p: any) => (p.id === id ? { ...p, ...extra } : p));
  await link({
    home: change("hello-world", { engine: { api: "^2.99" } }),
    other: change("hello-world", { state: "failed", lastError: "It broke" }),
  });
  await render(<Plugins />);
  expect(screen.getByText(/Needs a newer version of the app/)).toBeTruthy();
  await fireEvent.press(screen.getByText("Hello World"));
  expect(screen.queryByText("Open")).toBeNull();

  // Each server has its own list.
  await fireEvent.press(screen.getAllByLabelText("Back").pop()!);
  await fireEvent.press(screen.getByText("other"));
  expect(screen.queryByText(/Needs a newer version of the app/)).toBeNull();
  await fireEvent.press(screen.getByText("Hello World"));
  expect(screen.getByText("It broke")).toBeTruthy();
});

test("admins see the notice and who took a plugin over", async () => {
  await link(
    { home: asAdmin(LIST_27_1) },
    {
      plugins: [
        {
          id: "session-sharing",
          notice: "Use tmux instead",
          adoption: { developer: "Sam", version: "2.0.0" },
        },
      ],
    },
  );
  await render(<Plugins />);
  expect(await screen.findByText(/Sam/)).toBeTruthy();
  await fireEvent.press(screen.getByText("Session Sharing"));
  expect(screen.getByText("Use tmux instead")).toBeTruthy();
});

test("others never ask for the admin registry", async () => {
  await link({ home: LIST_27_1 });
  asked = [];
  await render(<Plugins />);
  await waitFor(() => expect(asked).toContain("/plugins"));
  expect(asked).not.toContain("/plugins/registry");
});
