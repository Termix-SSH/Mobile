import { act, renderHook } from "@testing-library/react-native";
import { useRef } from "react";
import { useFirstConnect } from "@/features/terminal/useFirstConnect";

const conn = { connect: jest.fn(), resize: jest.fn() };

async function setup(restored: boolean, isVisible: boolean) {
  return renderHook(
    (visible: boolean) => {
      const connRef = useRef(conn as any);
      const sizeRef = useRef<{ cols: number; rows: number } | null>(null);
      const connectedOnce = useRef(false);
      return useFirstConnect({
        connRef,
        sizeRef,
        connectedOnce,
        restored,
        isVisible: visible,
      });
    },
    { initialProps: isVisible },
  );
}

beforeEach(() => {
  jest.useFakeTimers();
  conn.connect.mockClear();
  conn.resize.mockClear();
});
afterEach(() => jest.useRealTimers());

test("connects once, with the size after the placeholder", async () => {
  const hook = await setup(false, true);
  await act(async () => {
    hook.result.current(10, 5);
    hook.result.current(80, 24);
    jest.advanceTimersByTime(50);
  });
  expect(conn.connect).toHaveBeenCalledTimes(1);
  expect(conn.connect).toHaveBeenCalledWith(80, 24);
  await act(async () => hook.result.current(90, 30));
  expect(conn.resize).toHaveBeenCalledWith(90, 30);
});

test("a restored tab waits until it is shown", async () => {
  const hook = await setup(true, false);
  await act(async () => {
    hook.result.current(80, 24);
    jest.advanceTimersByTime(500);
  });
  expect(conn.connect).not.toHaveBeenCalled();
  await hook.rerender(true);
  expect(conn.connect).toHaveBeenCalledWith(80, 24);
});
