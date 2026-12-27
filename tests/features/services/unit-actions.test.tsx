import { act, renderHook } from "@testing-library/react-native";
import type { ServicesBackend } from "@/features/services/backend/types";
import { stateTone } from "@/features/services/state";
import { useUnitActions } from "@/features/services/useUnitActions";
import { ExecError } from "@/core/exec";
import { toast } from "@/utils/toast";

const mockConfirm = jest.fn();
jest.mock("@/ui", () => ({ useConfirm: () => mockConfirm }));
jest.mock("@/utils/toast", () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));

async function setup() {
  const action = jest.fn(async () => "active");
  const reload = jest.fn(async () => {});
  const { result } = await renderHook(() =>
    useUnitActions({ action } as unknown as ServicesBackend, reload),
  );
  return { action, reload, result };
}

test("starting runs right away and reloads", async () => {
  const { action, reload, result } = await setup();
  await act(() => result.current.run("nginx.service", "start"));
  expect(mockConfirm).not.toHaveBeenCalled();
  expect(action).toHaveBeenCalledWith("nginx.service", "start");
  expect(reload).toHaveBeenCalled();
  expect(result.current.busy).toBeNull();
});

test("stopping asks first and does nothing on no", async () => {
  mockConfirm.mockResolvedValueOnce(false);
  const { action, result } = await setup();
  await act(() => result.current.run("nginx.service", "stop"));
  expect(mockConfirm).toHaveBeenCalled();
  expect(action).not.toHaveBeenCalled();
});

test("a password prompt that was closed is no error, a refusal is", async () => {
  const { action, result } = await setup();
  action.mockRejectedValueOnce(new ExecError("cancelled", "Cancelled"));
  await act(() => result.current.run("nginx.service", "start"));
  expect(toast.error).not.toHaveBeenCalled();
  action.mockRejectedValueOnce(new ExecError("sudo", "sudo said no"));
  await act(() => result.current.run("nginx.service", "start"));
  expect(toast.error).toHaveBeenCalledWith("sudo said no");
});

test("a unit's state picks its tone", () => {
  expect(stateTone("active")).toBe("ok");
  expect(stateTone("failed")).toBe("error");
  expect(stateTone("inactive")).toBe("neutral");
});
