import { act, renderHook } from "@testing-library/react-native";
import { useHostWrites } from "@/screens/hosts/useHostWrites";

jest.mock("@/ui", () => ({ useConfirm: () => jest.fn(async () => true) }));
jest.mock("@/utils/toast", () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));

test("a copy of a host keeps its look and what features saved for it", async () => {
  const create = jest.fn(async (host: any) => host);
  const { result } = await renderHook(() =>
    useHostWrites({ hosts: { create } } as any),
  );
  await act(() =>
    result.current.clone({
      id: 1,
      name: "web",
      ip: "10.0.0.1",
      port: 22,
      username: "root",
      pin: true,
      color: "#22c55e",
      icon: "server",
      sudoPassword: "sudo",
      macAddress: "aa:bb:cc:dd:ee:ff",
      quickActions: [{ name: "up", snippetId: 3 }],
      pluginSettings: {
        vault: { profileId: 4 },
        tunnels: { tunnelConnections: [{ id: "x" }] },
        "file-manager": { ftpPort: 21 },
      },
      enableFtp: true,
    } as any),
  );
  const copy = create.mock.calls[0][0];
  expect(copy).toMatchObject({
    name: "web (copy)",
    pin: false,
    color: "#22c55e",
    icon: "server",
    sudoPassword: "sudo",
    macAddress: "aa:bb:cc:dd:ee:ff",
    quickActions: [{ name: "up", snippetId: 3 }],
    enableFtp: true,
  });
  expect(copy.pluginSettingsPatch).toEqual({
    vault: { profileId: 4 },
    "file-manager": { ftpPort: 21 },
  });
});
