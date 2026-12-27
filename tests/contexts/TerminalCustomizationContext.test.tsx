import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, renderHook } from "@testing-library/react-native";
import {
  TerminalCustomizationProvider,
  useTerminalCustomization,
} from "@/contexts/TerminalCustomizationContext";

const open = () =>
  renderHook(() => useTerminalCustomization(), {
    wrapper: TerminalCustomizationProvider,
  });

test("two changes at once are both kept", async () => {
  const { result } = await open();
  await act(async () => {
    const { updateConfig } = result.current;
    await Promise.all([
      updateConfig({ fontSize: 18 }),
      updateConfig({ lineHeight: 1.5 }),
    ]);
  });
  expect(result.current.config).toMatchObject({
    fontSize: 18,
    lineHeight: 1.5,
  });
});

test("a change that can't be saved rejects", async () => {
  const { result } = await open();
  jest
    .spyOn(AsyncStorage, "setItem")
    .mockRejectedValueOnce(new Error("disk full"));
  await act(async () => {
    await expect(result.current.updateConfig({ fontSize: 20 })).rejects.toThrow(
      "disk full",
    );
  });
});
