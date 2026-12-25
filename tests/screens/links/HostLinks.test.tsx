import { act, render, waitFor } from "@testing-library/react-native";
import { Linking } from "react-native";
import { takeHostForm } from "@/core/links/host-form";
import { HostLinks } from "@/screens/links/HostLinks";

const mockConfirm = jest.fn();
const mockOpenAs = jest.fn(async () => true);
const mockTab = jest.fn();
const mockError = jest.fn();
let mockApp = { authFlowVisible: false, welcomeVisible: false };
let mockLock = { enabled: false, locked: false };
let mockQuick = true;
const mockRepos = {
  hosts: {
    list: async () => [
      { id: 1, name: "web", ip: "10.0.0.1", port: 22, username: "root" },
    ],
  },
};

jest.mock("expo-router", () => ({
  useRootNavigationState: () => ({ key: "root" }),
}));
jest.mock("@/contexts/AppContext", () => ({ useAppContext: () => mockApp }));
jest.mock("@/contexts/AppLockContext", () => ({
  useAppLock: () => mockLock,
}));
jest.mock("@/core/data/hooks", () => ({ useRepositories: () => mockRepos }));
jest.mock("@/core/features", () => ({ useCapability: () => mockQuick }));
jest.mock("@/screens/hosts/useOpenHost", () => ({
  useOpenHostAs: () => mockOpenAs,
}));
jest.mock("@/screens/shell/navigate", () => ({
  openTab: (href: string) => mockTab(href),
}));
jest.mock("@/ui", () => ({ useConfirm: () => mockConfirm }));
jest.mock("@/utils/toast", () => ({
  toast: { error: (message: string) => mockError(message) },
}));

let send: (url: string) => Promise<void>;

beforeEach(() => {
  jest.clearAllMocks();
  mockApp = { authFlowVisible: false, welcomeVisible: false };
  mockLock = { enabled: false, locked: false };
  mockQuick = true;
  takeHostForm();
  jest.spyOn(Linking, "getInitialURL").mockResolvedValue(null);
  jest.spyOn(Linking, "addEventListener").mockImplementation(((
    _type: string,
    listener: (event: { url: string }) => void,
  ) => {
    send = (url) => act(async () => listener({ url }));
    return { remove: jest.fn() };
  }) as never);
});

test("a saved host is asked about first, and opens only on yes", async () => {
  await render(<HostLinks />);
  mockConfirm.mockResolvedValueOnce(false);
  await send("ssh://root:secret@10.0.0.1");
  expect(mockConfirm).toHaveBeenCalledWith(
    expect.objectContaining({
      title: "Connect to web?",
      description: "A link asks to open SSH to root@10.0.0.1:22.",
    }),
  );
  expect(mockOpenAs).not.toHaveBeenCalled();
  mockConfirm.mockResolvedValueOnce(true);
  await send("ssh://root@10.0.0.1");
  expect(mockOpenAs).toHaveBeenCalledWith(
    expect.objectContaining({ id: 1 }),
    "terminal",
  );
  expect(takeHostForm()).toBeNull();
});

test("an unknown machine fills a form and connects to nothing", async () => {
  await render(<HostLinks />);
  await send("ssh://me@new.lan:2200");
  expect(mockTab).toHaveBeenCalledWith("/(tabs)/hosts?action=link");
  expect(takeHostForm()).toMatchObject({
    form: "quick",
    link: { address: "new.lan", port: 2200, username: "me" },
  });
  await send("rdp://win.lan");
  expect(takeHostForm()).toMatchObject({
    form: "add",
    draft: { ip: "win.lan", enableRdp: true },
  });
  mockQuick = false;
  expect(mockConfirm).not.toHaveBeenCalled();
  expect(mockOpenAs).not.toHaveBeenCalled();
});

test("an add host link fills the form", async () => {
  await render(<HostLinks />);
  await send("termix://add-host#v=1&address=10.0.0.1&user=root");
  expect(takeHostForm()).toMatchObject({
    form: "add",
    draft: { ip: "10.0.0.1", username: "root" },
  });
  expect(mockConfirm).not.toHaveBeenCalled();
});

test("a broken link says so, any other link is not ours", async () => {
  await render(<HostLinks />);
  await send("ssh://-oProxyCommand=x");
  expect(mockError).toHaveBeenCalledWith("Can't read that link");
  mockError.mockClear();
  await send("termix-mobile://open?hostId=1");
  expect(mockError).not.toHaveBeenCalled();
  expect(mockTab).not.toHaveBeenCalled();
});

test("a link waits for the app lock", async () => {
  mockLock = { enabled: true, locked: true };
  const view = await render(<HostLinks />);
  await send("ssh://new.lan");
  expect(mockTab).not.toHaveBeenCalled();
  mockLock = { enabled: true, locked: false };
  await view.rerender(<HostLinks />);
  await waitFor(() => expect(mockTab).toHaveBeenCalled());
});

test("a second link does not change an open question", async () => {
  await render(<HostLinks />);
  let answer = (_yes: boolean) => {};
  mockConfirm.mockReturnValue(
    new Promise<boolean>((resolve) => (answer = resolve)),
  );
  await send("ssh://root@10.0.0.1");
  await send("ssh://other.lan");
  expect(mockConfirm).toHaveBeenCalledTimes(1);
  expect(mockTab).not.toHaveBeenCalled();
  await act(async () => answer(false));
});
