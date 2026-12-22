import { act, renderHook, waitFor } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { plainStore } from "@/core/storage/kv";
import {
  DEFAULT_SIDEBAR,
  loadSidebar,
  resetSidebar,
  toggleClosed,
  togglePin,
  updateSidebar,
  useSidebar,
} from "@/screens/shell/store";

beforeEach(async () => {
  await AsyncStorage.clear();
  resetSidebar();
});

test("pins, closed folders and hiding survive a restart", async () => {
  const first = await renderHook(() => useSidebar());
  await act(async () => {
    await loadSidebar();
    togglePin("docker");
    togglePin("tools");
    toggleClosed("Work");
    updateSidebar({ hidden: true });
  });
  const want = {
    hidden: true,
    pinned: ["home", "sessions", "docker"],
    closed: ["Work"],
  };
  expect(first.result.current).toEqual(want);
  await first.unmount();

  resetSidebar();
  const next = await renderHook(() => useSidebar());
  await waitFor(() => expect(next.result.current).toEqual(want));
});

test("a broken saved value falls back to the defaults", async () => {
  await plainStore.setJson("shell.sidebar", { hidden: "yes", pinned: 4 });
  const { result } = await renderHook(() => useSidebar());
  await act(async () => loadSidebar());
  expect(result.current).toEqual(DEFAULT_SIDEBAR);
});
