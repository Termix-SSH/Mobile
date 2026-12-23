import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { ApiError } from "@/core/api/errors";
import { sessionRecordingFeature } from "@/features/session-recording/register";
import { clock, typeName } from "@/features/session-recording/format";
import Recordings from "@/features/session-recording/Recordings";

const mockPush = jest.fn();
let mockParams: Record<string, string> = {};
const mockList = jest.fn();
const mockClient = {
  accountId: "a",
  api: { recordings: { list: (filters: unknown) => mockList(filters) } },
};
let mockHost: unknown = null;

jest.mock("@/contexts/ThemeContext", () => ({
  useThemeColor: () => (token: string) => token,
  useTheme: () => ({ isDark: true }),
}));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock("expo-router", () => ({
  router: { push: (to: unknown) => mockPush(to) },
  useRouter: () => ({
    back: jest.fn(),
    push: (to: unknown) => mockPush(to),
  }),
  useLocalSearchParams: () => mockParams,
}));
jest.mock("@/core/data/hooks", () => {
  const repos = { hosts: { get: async () => mockHost } };
  return { useRepositories: () => repos };
});
jest.mock("@/core/sync", () => ({
  serverHostId: async (_account: string, host: { serverId?: number }) =>
    host.serverId ?? null,
}));
jest.mock("@/features/session-recording/client", () => ({
  useRecordingsClient: () => mockClient,
}));

const row = (id: number, extra = {}) => ({
  id,
  hostId: 1,
  username: "maria",
  target: `box-${id}`,
  startedAt: "2026-12-20T15:30:00Z",
  endedAt: "2026-12-20T15:31:05Z",
  duration: 65,
  protocol: "ssh",
  format: "asciicast",
  hold: false,
  sizeBytes: 10,
  ...extra,
});

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
  mockHost = null;
  mockList.mockReset();
});

test("times and types read plainly", () => {
  expect([clock(-5), clock(65_400), clock(7_265_000)]).toEqual([
    "0:00",
    "1:05",
    "2:01:05",
  ]);
  expect([typeName("rdp"), typeName("other")]).toEqual(["RDP", "OTHER"]);
});

test("someone who may audit sees everyone's and can pick their own", async () => {
  mockList.mockResolvedValue({ recordings: [row(1)], total: 1 });
  await render(<Recordings />);
  expect(await screen.findByText("box-1")).toBeTruthy();
  expect(mockList).toHaveBeenLastCalledWith(
    expect.objectContaining({ everyone: true }),
  );
  expect(screen.getByText(/SSH \| maria \| .* \| 1:05/)).toBeTruthy();
  expect(screen.getByText("Everyone")).toBeTruthy();
  await fireEvent.press(screen.getByText("box-1"));
  expect(mockPush).toHaveBeenCalledWith({
    pathname: "/tabs/settings/Recording",
    params: { id: "1" },
  });
});

test("without the right it falls back to the person's own", async () => {
  mockList.mockImplementation(async ({ everyone }) => {
    if (everyone) throw new ApiError("no", 403);
    return {
      recordings: [row(2, { endedAt: null, hold: true })],
      total: 1,
    };
  });
  await render(<Recordings />);
  expect(await screen.findByText("box-2")).toBeTruthy();
  expect(screen.getByText("Live")).toBeTruthy();
  expect(screen.getByText("On hold")).toBeTruthy();
  expect(screen.queryByText("Everyone")).toBeNull();
  expect(screen.queryByText(/maria/)).toBeNull();
});

test("loads more, and searches after a pause in typing", async () => {
  mockList.mockImplementation(async ({ offset }) => ({
    recordings: [row(offset ? 4 : 3)],
    total: 2,
  }));
  await render(<Recordings />);
  await fireEvent.press(await screen.findByText("Show more"));
  expect(await screen.findByText("box-4")).toBeTruthy();
  expect(screen.getByText("box-3")).toBeTruthy();
  mockList.mockResolvedValue({ recordings: [], total: 0 });
  await fireEvent.changeText(
    screen.getByPlaceholderText(/Search host/),
    " web ",
  );
  expect(await screen.findByText("No recordings match")).toBeTruthy();
  expect(mockList).toHaveBeenLastCalledWith(
    expect.objectContaining({ search: "web" }),
  );
});

test("an error can be tried again", async () => {
  mockList.mockRejectedValueOnce(new ApiError("Server is busy", 503));
  await render(<Recordings />);
  const again = await screen.findByText("Try again");
  mockList.mockResolvedValue({ recordings: [], total: 0 });
  await fireEvent.press(again);
  expect(await screen.findByText("No recordings yet")).toBeTruthy();
});

test("one host asks with the server's id for it", async () => {
  mockParams = { hostId: "5" };
  mockHost = { id: 5, serverId: 77, name: "nas" };
  mockList.mockResolvedValue({ recordings: [row(6)], total: 1 });
  await render(<Recordings />);
  expect(await screen.findByText("box-6")).toBeTruthy();
  for (const [filters] of mockList.mock.calls) {
    expect(filters).toMatchObject({ hostId: 77 });
  }
});

test("a host that is only on the phone has none, and nothing is asked", async () => {
  mockParams = { hostId: "5" };
  mockHost = { id: 5, name: "nas" };
  await render(<Recordings />);
  expect(
    await screen.findByText("This host is not on the server"),
  ).toBeTruthy();
  expect(mockList).not.toHaveBeenCalled();
});

test("needs the built in feature, and opens from a host", async () => {
  expect(sessionRecordingFeature.requires).toEqual({
    plugin: "session-recording",
    builtInOnly: true,
  });
  const close = jest.fn();
  await act(async () => {
    sessionRecordingFeature.hostActions![0].run(
      { id: 5 } as never,
      { close } as never,
    );
  });
  expect(close).toHaveBeenCalled();
  expect(mockPush).toHaveBeenCalledWith({
    pathname: "/tabs/settings/Recordings",
    params: { hostId: "5" },
  });
});
