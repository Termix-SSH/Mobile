import { renderHook } from "@testing-library/react-native";
import { useLatest } from "@/utils/use-latest";

test("only the newest load counts, and none once the screen is gone", async () => {
  const { result, unmount } = await renderHook(() => useLatest());
  const first = result.current();
  expect(first()).toBe(true);
  const second = result.current();
  expect(first()).toBe(false);
  expect(second()).toBe(true);
  await unmount();
  expect(second()).toBe(false);
});
