import { fireEvent, render, screen } from "@testing-library/react-native";
import { ConnectionBanner } from "@/features/terminal/ConnectionBanner";

jest.mock("@/contexts/ThemeContext", () => ({
  useThemeColor: () => () => "#888",
}));

const base = {
  pending: 0,
  pendingHeld: false,
  onReconnectNow: jest.fn(),
  onSend: jest.fn(),
  onDiscard: jest.fn(),
};

test("nothing while connected, a line with its button while it reconnects", async () => {
  const { rerender } = await render(
    <ConnectionBanner {...base} state={{ status: "connected" } as any} />,
  );
  expect(screen.queryByText("Reconnect now")).toBeNull();
  await rerender(
    <ConnectionBanner
      {...base}
      state={
        {
          status: "reconnecting",
          attempt: 2,
          nextAt: null,
          reason: "Network is gone",
        } as any
      }
    />,
  );
  expect(screen.getByText("Reconnecting | try 2")).toBeTruthy();
  expect(screen.getByText("Network is gone")).toBeTruthy();
  await fireEvent.press(screen.getByText("Reconnect now"));
  expect(base.onReconnectNow).toHaveBeenCalled();
});

test("held input can be sent or dropped", async () => {
  await render(
    <ConnectionBanner
      {...base}
      pending={3}
      pendingHeld
      state={{ status: "connected" } as any}
    />,
  );
  await fireEvent.press(screen.getByText("Send"));
  await fireEvent.press(screen.getByText("Discard"));
  expect(base.onSend).toHaveBeenCalled();
  expect(base.onDiscard).toHaveBeenCalled();
});
