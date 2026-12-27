import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { AppState } from "react-native";
import { DockerView } from "@/features/docker/Docker";
import type { DockerBackend } from "@/features/docker/backend/types";
import type { DockerContainer, SSHHost } from "@/types";
import { toast } from "@/utils/toast";

jest.mock("@/contexts/ThemeContext", () => ({
  useThemeColor: () => (token: string) => token,
}));
jest.mock("@/ui/bottom-inset", () => ({ useBottomInset: () => 0 }));
jest.mock("@/ui/Confirm", () => ({
  ...jest.requireActual("@/ui/Confirm"),
  useConfirm: () => async () => true,
}));
jest.mock("@/screens/sessions/shared", () => ({
  SessionFrame: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock("@/components/Screen", () => ({
  ScreenHeader: ({ status }: { status: React.ReactNode }) => status,
}));
jest.mock("@/features/docker/DockerConsole", () => ({
  DockerConsole: () => null,
}));
jest.mock("@/utils/toast", () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));

const host = { id: 1, name: "web" } as SSHHost;
const nginx = (state: string) =>
  ({ id: "abc", name: "nginx", image: "nginx:1", state }) as DockerContainer;

function backendWith(over: Partial<DockerBackend>): DockerBackend {
  return {
    via: "local",
    check: async () => ({ available: true }),
    containers: async () => [nginx("running")],
    logs: async () => "",
    stacksEnabled: async () => false,
    ...over,
  } as unknown as DockerBackend;
}

beforeEach(() => {
  Object.defineProperty(AppState, "currentState", {
    value: "active",
    configurable: true,
  });
});

afterEach(() => jest.useRealTimers());

test("an open container shows its new state after a stop", async () => {
  let state = "running";
  const backend = backendWith({
    containers: async () => [nginx(state)],
    action: async () => {
      state = "exited";
    },
  });
  await render(<DockerView host={host} backend={backend} />);
  await act(async () => {});
  await fireEvent.press(screen.getByText("nginx"));
  await act(async () => {
    fireEvent.press(screen.getByText("Stop"));
  });
  await act(async () => {});
  expect(screen.getByText("stopped")).toBeTruthy();
  expect(screen.getByText("Start")).toBeTruthy();
});

test("a host that stops answering is said once, not on every poll", async () => {
  jest.useFakeTimers();
  let down = false;
  const containers = jest.fn(async () => {
    if (down) throw new Error("connection lost");
    return [nginx("running")];
  });
  await render(
    <DockerView host={host} backend={backendWith({ containers })} />,
  );
  await act(async () => {});
  down = true;
  for (let i = 0; i < 3; i++) {
    await act(async () => void jest.advanceTimersByTime(5000));
  }
  expect(containers.mock.calls.length).toBeGreaterThan(3);
  expect(toast.error).toHaveBeenCalledTimes(1);
});
