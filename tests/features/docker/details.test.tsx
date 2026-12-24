import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { ContainerDetail } from "@/features/docker/ContainerDetail";
import { containerFacts, parseInspect } from "@/features/docker/details";

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock("@/utils/window-class", () => ({
  useWindowInfo: () => ({ isWide: false }),
}));
jest.mock("@/contexts/ThemeContext", () => ({
  useThemeColor: () => () => "#888",
  useTheme: () => ({ isDark: true }),
}));
jest.mock("@/features/docker/DockerConsole", () => ({
  DockerConsole: () => null,
}));
jest.mock("@/core/exec", () => ({ usePoll: () => {} }));

const found = {
  Id: "9f2c41d07ab3ffff",
  Created: "2026-11-02T09:12:00Z",
  RestartCount: 2,
  State: {
    Running: false,
    StartedAt: "2026-12-01T06:00:00Z",
    FinishedAt: "2026-12-02T06:00:00Z",
    ExitCode: 137,
  },
  Config: {
    Image: "nginx:1.29",
    Entrypoint: ["/entry.sh"],
    Cmd: ["nginx"],
    Env: ["DB_PASSWORD=a=b", "EMPTY"],
    Labels: { team: "web" },
  },
  HostConfig: {
    PortBindings: {
      "80/tcp": [
        { HostIp: "0.0.0.0", HostPort: "8080" },
        { HostIp: "127.0.0.1", HostPort: "" },
      ],
      "53/udp": null,
    },
  },
  Mounts: [
    { Type: "volume", Name: "data", Source: "/var/lib/x", Destination: "/d" },
    { Type: "bind", Source: "/opt", Destination: "/o", RW: false },
  ],
  NetworkSettings: {
    Networks: { web: { IPAddress: "172.18.0.2" }, host: null },
  },
};

test("reads what docker inspect prints", () => {
  const facts = containerFacts(parseInspect(JSON.stringify([found])));
  const of = (label: string) =>
    facts.general.find((row) => row.label === label)?.value;
  expect(of("ID")).toBe("9f2c41d07ab3");
  expect(of("Command")).toBe("/entry.sh nginx");
  expect(of("Exit code")).toBe("137");
  expect(of("Restarts")).toBe("2");
  expect(of("User")).toBeUndefined();
  expect(facts.ports).toEqual([
    { label: "80/tcp", value: "8080" },
    { label: "80/tcp", value: "127.0.0.1:Any free port" },
  ]);
  expect(facts.volumes.map((row) => row.value)).toEqual([
    "data",
    "/opt (read only)",
  ]);
  expect(facts.networks.map((row) => row.value)).toEqual(["172.18.0.2", "-"]);
  expect(facts.env[0]).toEqual({ label: "DB_PASSWORD", value: "a=b" });
  expect(() => parseInspect("[]")).toThrow("Failed to load details");
});

test("a container that never started has no odd dates", () => {
  const facts = containerFacts({
    State: {
      StartedAt: "0001-01-01T00:00:00Z",
      FinishedAt: "0001-01-01T00:00:00Z",
    },
  });
  expect(facts.general).toEqual([]);
});

const open = async (details: () => Promise<unknown>) => {
  await render(
    <ContainerDetail
      backend={{ details, logs: jest.fn(), console: jest.fn() } as any}
      container={
        { id: "a", name: "/web", image: "nginx", state: "exited" } as any
      }
      onBack={jest.fn()}
      onAction={jest.fn(async () => true)}
    />,
  );
  await act(async () => {
    fireEvent.press(screen.getByText("Details"));
  });
};

test("environment values stay hidden until asked for", async () => {
  await open(async () => found);
  expect(screen.getByText("DB_PASSWORD")).toBeTruthy();
  expect(screen.queryByText("a=b")).toBeNull();
  await fireEvent.press(screen.getByText("Show values"));
  expect(screen.getByText("a=b")).toBeTruthy();
  await fireEvent.press(screen.getByText("Hide values"));
  expect(screen.queryByText("a=b")).toBeNull();
});

test("says why the details could not be read", async () => {
  await open(async () => {
    throw new Error("no such container");
  });
  expect(screen.getByText("no such container")).toBeTruthy();
});
