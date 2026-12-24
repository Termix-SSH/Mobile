import { act, renderHook } from "@testing-library/react-native";
import {
  useSessionConnect,
  type SessionConnectTransport,
} from "@/screens/sessions/shared/useSessionConnect";

jest.mock("@/core/accounts/session", () => ({
  useSessionAccountId: () => "acc",
}));
jest.mock("@/core/accounts", () => ({
  useActiveAccount: () => ({ id: "acc" }),
  useClient: () => null,
}));

const host = { id: 7, name: "web" } as any;

function transport() {
  let answer: (result: unknown) => void = () => {};
  const t = {
    prefix: "docker",
    connect: jest.fn(
      (..._args: Parameters<SessionConnectTransport["connect"]>) =>
        new Promise<unknown>((resolve) => (answer = resolve)),
    ),
    submitTotp: jest.fn(async () => ({})),
    keepAlive: jest.fn(async () => {}),
    disconnect: jest.fn(async (_id: string) => {}),
  };
  return { t, answer: (result: unknown) => answer(result) };
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test("a tab closed while it connects ends the session and keeps no timer", async () => {
  const { t, answer } = transport();
  const ready = jest.fn();
  const hook = await renderHook(() =>
    useSessionConnect(host, t, ready, { autoConnect: true }),
  );
  await act(async () => {});
  const id = t.connect.mock.calls[0][0];
  await hook.unmount();
  t.disconnect.mockClear();
  const interval = jest.spyOn(globalThis, "setInterval");
  await act(async () => answer({}));
  // The server only knows the session once it answered.
  expect(t.disconnect).toHaveBeenCalledWith(id);
  expect(ready).not.toHaveBeenCalled();
  expect(interval).not.toHaveBeenCalled();
});

test("trying again ends the session of the try before", async () => {
  const { t, answer } = transport();
  const hook = await renderHook(() =>
    useSessionConnect(host, t, jest.fn(), { autoConnect: true }),
  );
  await act(async () => {});
  const first = t.connect.mock.calls[0][0];
  await act(async () => answer({ requires_totp: true }));
  expect(hook.result.current.state).toBe("totp");
  jest.setSystemTime(Date.now() + 5);
  await act(async () => void hook.result.current.retry());
  expect(t.disconnect).toHaveBeenCalledWith(first);
  await act(async () => answer({}));
  expect(hook.result.current.state).toBe("connected");
});
