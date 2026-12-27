import { fireEvent, render, screen } from "@testing-library/react-native";
import TunnelCard from "@/features/tunnels/TunnelCard";
import type { TunnelStatus } from "@/types";

jest.mock("@/contexts/ThemeContext", () => ({
  useThemeColor: () => (token: string) => token,
}));
jest.mock("expo-clipboard", () => ({ setStringAsync: jest.fn() }));

const tunnel = {
  sourcePort: 5432,
  endpointPort: 5432,
  endpointHost: "db",
  maxRetries: 3,
  retryInterval: 10,
  autoStart: false,
};

async function show(status?: string) {
  const onAction = jest.fn(async () => {});
  await render(
    <TunnelCard
      tunnel={tunnel}
      tunnelName="web"
      status={status ? ({ status, reason: "refused" } as TunnelStatus) : null}
      isLoading={false}
      onAction={onAction}
    />,
  );
  return onAction;
}

test("a stopped tunnel connects from its row button", async () => {
  const onAction = await show();
  await fireEvent.press(screen.getByLabelText("Connect"));
  expect(onAction).toHaveBeenCalledWith("connect");
  expect(screen.getByText("Disconnected")).toBeTruthy();
});

test("a running tunnel disconnects", async () => {
  const onAction = await show("connected");
  await fireEvent.press(screen.getByLabelText("Disconnect"));
  expect(onAction).toHaveBeenCalledWith("disconnect");
});

test("a failed tunnel says why", async () => {
  await show("error");
  expect(screen.getByText("Error | refused")).toBeTruthy();
});

test("a tunnel with no end host shows where it ends up", async () => {
  await render(
    <TunnelCard
      tunnel={{ ...tunnel, endpointHost: undefined }}
      tunnelName="web"
      status={null}
      isLoading={false}
      onAction={async () => {}}
    />,
  );
  expect(screen.getByText("localhost:5432 → 127.0.0.1:5432")).toBeTruthy();
});
