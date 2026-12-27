import { renderHook } from "@testing-library/react-native";
import { router } from "expo-router";

let mockPath = "/";
let mockParams: Record<string, string> = {};

jest.mock("expo-router", () => ({
  router: { replace: jest.fn(), push: jest.fn() },
  usePathname: () => mockPath,
  useGlobalSearchParams: () => mockParams,
}));

import { openLastPage, useRememberPage } from "@/screens/shell/last-page";

async function visit(path: string, params: Record<string, string> = {}) {
  mockPath = path;
  mockParams = params;
  await (await renderHook(() => useRememberPage())).unmount();
}

beforeEach(() => jest.clearAllMocks());

test("a fresh start opens Home", async () => {
  await visit("/");
  openLastPage();
  expect(router.replace).toHaveBeenCalledWith("/(tabs)/home");
  expect(router.push).not.toHaveBeenCalled();
});

test("a restarted window opens the tab it was on", async () => {
  await visit("/settings");
  await visit("/");
  openLastPage();
  expect(router.replace).toHaveBeenCalledWith("/(tabs)/settings");
  expect(router.push).not.toHaveBeenCalled();
});

test("a page over the tabs comes back with the tab under it", async () => {
  await visit("/settings");
  await visit("/tabs/settings/Section", { id: "terminal" });
  await visit("/");
  openLastPage();
  expect(router.replace).toHaveBeenCalledWith("/(tabs)/settings");
  expect(router.push).toHaveBeenCalledWith({
    pathname: "/tabs/settings/Section",
    params: { id: "terminal" },
  });
});

test("a page that was closed stays closed", async () => {
  await visit("/tabs/settings/Logs");
  await visit("/hosts");
  openLastPage();
  expect(router.replace).toHaveBeenCalledWith("/(tabs)/hosts");
  expect(router.push).not.toHaveBeenCalled();
});
