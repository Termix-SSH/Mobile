import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { ApiError } from "@/core/api/errors";
import RecordingPlayer from "@/features/session-recording/RecordingPlayer";
import { SeekBar } from "@/ui";

const mockSent: any[] = [];
let mockWeb: any;
const mockAwake = jest.fn();
const mockApi = { get: jest.fn(), index: jest.fn(), read: jest.fn() };
const mockClient = { accountId: "a", api: { recordings: mockApi } };

jest.mock("@/contexts/ThemeContext", () => {
  const color = (token: string) => token;
  return {
    useThemeColor: () => color,
    useTheme: () => ({ appTheme: "dark" }),
  };
});
jest.mock("@/contexts/TerminalCustomizationContext", () => {
  const config = {};
  return { useTerminalCustomization: () => ({ config }) };
});
jest.mock("@/features/terminal/settings", () => ({
  resolveTerminalSettings: () => ({
    fontSize: 14,
    colors: { background: "#101010" },
  }),
}));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock("expo-router", () => ({
  useRouter: () => ({ back: jest.fn(), push: jest.fn() }),
  useLocalSearchParams: () => ({ id: "9" }),
}));
jest.mock("@/utils/keep-screen-on", () => ({
  useKeepScreenOn: (on: boolean) => mockAwake(on),
}));
jest.mock("@/features/session-recording/player-page", () => ({
  loadPlayerPage: async () => "<html></html>",
}));
jest.mock("@/features/session-recording/client", () => ({
  useRecordingsClient: () => mockClient,
}));
jest.mock("@/ui/web-view", () => {
  const React = jest.requireActual("react");
  const { View } = jest.requireActual("react-native");
  function MockWebView(props: any) {
    mockWeb = props;
    React.useImperativeHandle(props.ref, () => ({
      injectJavaScript: (code: string) =>
        mockSent.push(
          JSON.parse(/termixPlayer\((.*)\); true;$/.exec(code)![1]),
        ),
    }));
    return <View testID="web" />;
  }
  return { WebView: MockWebView, webFill: () => ({}) };
});

const recording = {
  id: 9,
  target: "web-01",
  protocol: "ssh",
  format: "asciicast",
  startedAt: "2026-12-20T15:30:00Z",
};
const say = (message: unknown) =>
  act(async () => {
    await mockWeb.onMessage({
      nativeEvent: { data: JSON.stringify(message) },
    });
  });
const last = () => mockSent[mockSent.length - 1];
const playing = {
  type: "state",
  position: 3000,
  playing: true,
  seeking: false,
  ended: false,
  failed: false,
};

beforeEach(() => {
  jest.clearAllMocks();
  mockSent.length = 0;
  mockApi.get.mockResolvedValue(recording);
  mockApi.index.mockResolvedValue({ durationMs: 60_000, points: [] });
  mockApi.read.mockResolvedValue(new Uint8Array([104, 105]));
});

test("opens, hands over the asked bytes, plays, seeks and changes speed", async () => {
  await render(<RecordingPlayer />);
  await screen.findByTestId("web");
  await say({ type: "ready" });
  expect(last()).toMatchObject({
    type: "open",
    format: "asciicast",
    speed: 1,
    skipIdle: true,
  });
  await say({ type: "read", id: 1, start: 0, end: 2 });
  expect(mockApi.read).toHaveBeenCalledWith(9, 0, 2, expect.anything());
  expect(last()).toEqual({ type: "bytes", id: 1, data: "aGk=" });

  await fireEvent.press(screen.getByLabelText("Play"));
  expect(last()).toEqual({ type: "play" });
  await say(playing);
  expect(mockAwake).toHaveBeenLastCalledWith(true);
  expect(screen.getByText("0:03")).toBeTruthy();
  await fireEvent.press(screen.getByLabelText("Pause"));
  expect(last()).toEqual({ type: "pause" });
  await fireEvent.press(screen.getByText("4x"));
  expect(last()).toEqual({ type: "speed", speed: 4 });
  await fireEvent.press(screen.getByText("Skip idle"));
  expect(last()).toEqual({ type: "skipIdle", skipIdle: false });

  await fireEvent(screen.getByTestId("seek-bar"), "accessibilityAction", {
    nativeEvent: { actionName: "increment" },
  });
  expect(last()).toEqual({ type: "seek", position: 8000 });
});

test("bytes that fail to load are told to the page", async () => {
  mockApi.read.mockRejectedValue(new ApiError("gone", 404));
  await render(<RecordingPlayer />);
  await screen.findByTestId("web");
  await say({ type: "read", id: 2, start: 0, end: 2 });
  expect(last()).toEqual({ type: "bytes", id: 2, data: null });
  await say({ ...playing, failed: true });
  expect(screen.getByText("Could not load this recording")).toBeTruthy();
});

test("a refused recording says why and can be tried again", async () => {
  mockApi.get.mockRejectedValueOnce(new ApiError("Not allowed", 403));
  await render(<RecordingPlayer />);
  await fireEvent.press(await screen.findByText("Try again"));
  expect(await screen.findByTestId("web")).toBeTruthy();
});

test("a RustDesk recording points at the web app", async () => {
  mockApi.get.mockResolvedValue({ ...recording, protocol: "rustdesk" });
  await render(<RecordingPlayer />);
  expect(
    await screen.findByText(/RustDesk recordings can't play/),
  ).toBeTruthy();
  expect(screen.queryByText("Try again")).toBeNull();
});

test("the bar seeks to where it was let go", async () => {
  const onSeek = jest.fn();
  await render(
    <SeekBar
      position={0}
      duration={10_000}
      label="Position"
      format={(ms) => `${ms} ms`}
      onSeek={onSeek}
    />,
  );
  const bar = screen.getByTestId("seek-bar");
  await fireEvent(bar, "layout", { nativeEvent: { layout: { width: 200 } } });
  const at = (locationX: number) => ({ nativeEvent: { locationX } });
  await fireEvent(bar, "responderGrant", at(20));
  await fireEvent(bar, "responderMove", at(100));
  expect(bar.props.accessibilityValue.text).toBe("5000 ms / 10000 ms");
  expect(onSeek).not.toHaveBeenCalled();
  await fireEvent(bar, "responderRelease", at(500));
  expect(onSeek).toHaveBeenCalledWith(10_000);
});
