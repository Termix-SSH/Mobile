import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { ConfirmProvider } from "@/ui";
import React from "react";
import {
  FileManager,
  type FileManagerHandle,
} from "@/features/file-manager/FileManager";
import type {
  FileBackend,
  FileEntry,
} from "@/features/file-manager/backend/types";
import { resetFileSettingsForTests } from "@/features/file-manager/settings";
import { resetStorage } from "../../helpers/http";

jest.mock("@/contexts/ThemeContext", () => ({
  useThemeColor: () => () => "#000000",
  useTheme: () => ({ isDark: true }),
}));
jest.mock("react-native-safe-area-context", () => ({
  ...jest.requireActual("react-native-safe-area-context"),
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock("expo-file-system", () =>
  require("../../helpers/fakeFileSystem").fakeFileSystem(),
);
jest.mock("expo-sharing", () => ({ shareAsync: jest.fn() }));
jest.mock("expo-clipboard", () => ({ setStringAsync: jest.fn() }));
jest.mock("expo-document-picker", () => ({ getDocumentAsync: jest.fn() }));

let mockBackend: FileBackend;
jest.mock("@/features/file-manager/connection/useFileBackend", () => ({
  useFileBackend: () => ({
    state: { phase: "ready", backend: mockBackend },
    retry: jest.fn(),
    switchOrigin: jest.fn(),
    relayReady: jest.fn(),
    relayFailed: jest.fn(),
  }),
}));

const entry = (dir: string, name: string, over: Partial<FileEntry> = {}) => ({
  name,
  path: `${dir === "/" ? "" : dir}/${name}`,
  type: "file" as const,
  size: 10,
  mtime: null,
  mode: 0o644,
  ...over,
});

function fakeBackend(tree: Record<string, FileEntry[]>) {
  return {
    kind: "sftp",
    home: jest.fn(async () => "/home/u"),
    list: jest.fn(async (path: string) => ({ path, files: tree[path] ?? [] })),
    readText: jest.fn(async () => ({ text: "echo hi", size: 7 })),
    remove: jest.fn(async () => {}),
    mkdir: jest.fn(async () => {}),
    copy: jest.fn(async () => {}),
    chmod: jest.fn(async () => {}),
    trash: null,
    symlink: null,
    close: jest.fn(),
  } as unknown as FileBackend;
}

const host = { id: 1, name: "web", defaultPath: "/" } as any;

beforeEach(async () => {
  await resetStorage();
  resetFileSettingsForTests();
});

async function show() {
  await render(
    <ConfirmProvider>
      <FileManager host={host} type="filemanager" isVisible />
    </ConfirmProvider>,
  );
  await act(async () => {});
}

test("opens home, lists folders first and walks into one", async () => {
  mockBackend = fakeBackend({
    "/home/u": [
      entry("/home/u", "notes.txt"),
      entry("/home/u", "src", { type: "directory" }),
    ],
    "/home/u/src": [entry("/home/u/src", "main.go")],
  });
  await show();
  expect(mockBackend.home).toHaveBeenCalled();
  expect(screen.getByText("notes.txt")).toBeTruthy();
  await fireEvent.press(screen.getByLabelText("src"));
  await act(async () => {});
  expect(mockBackend.list).toHaveBeenLastCalledWith("/home/u/src");
  expect(screen.getByText("main.go")).toBeTruthy();
});

test("hidden files follow the setting and search filters by name", async () => {
  mockBackend = fakeBackend({
    "/home/u": [entry("/home/u", ".env"), entry("/home/u", "app.ts")],
  });
  await show();
  expect(screen.getByText(".env")).toBeTruthy();
  await fireEvent.press(screen.getByLabelText("Search"));
  await fireEvent.changeText(
    screen.getByPlaceholderText("Filter by name"),
    "app",
  );
  // The search waits for typing to stop.
  await waitFor(() => expect(screen.queryByText(".env")).toBeNull());
  expect(screen.getByText("app.ts")).toBeTruthy();
});

test("a text file opens in the editor", async () => {
  mockBackend = fakeBackend({ "/home/u": [entry("/home/u", "run.sh")] });
  await show();
  await fireEvent.press(screen.getByLabelText("run.sh"));
  await act(async () => {});
  expect(mockBackend.readText).toHaveBeenCalledWith(
    "/home/u/run.sh",
    10 * 1024 * 1024,
  );
  expect(screen.getByText("/home/u/run.sh")).toBeTruthy();
});

test("with no trash, delete asks and then deletes for good", async () => {
  mockBackend = fakeBackend({ "/home/u": [entry("/home/u", "old.log")] });
  await show();
  await fireEvent.press(screen.getByLabelText("More for old.log"));
  await fireEvent.press(await screen.findByText("Delete"));
  await act(async () => {});
  await fireEvent.press(await screen.findByText("Delete", { exact: true }));
  await act(async () => {});
  expect(mockBackend.remove).toHaveBeenCalledWith(
    [expect.objectContaining({ path: "/home/u/old.log" })],
    true,
  );
});

test("a render after an upload finished keeps the uploaded file", async () => {
  mockBackend = fakeBackend({ "/home/u": [] });
  (mockBackend as any).upload = jest.fn(async () => {});
  (mockBackend as any).uploadedBytes = jest.fn(async () => 0);
  const ref = React.createRef<FileManagerHandle>();
  const view = (n: number) => (
    <ConfirmProvider>
      <FileManager
        ref={ref}
        host={host}
        type="filemanager"
        isVisible
        // A new one each render, like the terminal companion passes.
        tools={<React.Fragment key={n} />}
      />
    </ConfirmProvider>
  );
  const { rerender } = await render(view(1));
  await act(async () => {});
  await act(async () => {
    ref.current!.uploadLocal([{ path: "/l/a.txt", name: "a.txt" }]);
  });
  await act(async () => {});
  expect((mockBackend as any).upload).toHaveBeenCalled();
  await rerender(view(2));
  await act(async () => {});
  await rerender(view(3));
  await act(async () => {});
  expect(mockBackend.remove).not.toHaveBeenCalled();
});

test("a long press opens the same menu as the row's button", async () => {
  mockBackend = fakeBackend({ "/home/u": [entry("/home/u", "old.log")] });
  await show();
  const labels = () =>
    screen.getAllByRole("menuitem").map((m) => m.props.accessibilityLabel);
  await fireEvent.press(screen.getByLabelText("More for old.log"));
  const fromButton = labels();
  await fireEvent.press(screen.getByLabelText("Close menu"));
  await fireEvent(screen.getByLabelText("old.log"), "longPress", {
    nativeEvent: { pageX: 1, pageY: 1 },
  });
  expect(labels()).toEqual(fromButton);
  expect(fromButton).toEqual(
    expect.arrayContaining(["Rename", "Copy to", "Permissions", "Delete"]),
  );
});

test("select from the menu picks the row and shows the bulk tools", async () => {
  mockBackend = fakeBackend({
    "/home/u": [entry("/home/u", "a.log"), entry("/home/u", "b.log")],
  });
  await show();
  await fireEvent.press(screen.getByLabelText("More for a.log"));
  await fireEvent.press(screen.getByLabelText("Select"));
  expect(screen.getByText("1 selected")).toBeTruthy();
  await fireEvent.press(screen.getByLabelText("b.log"));
  expect(screen.getByText("2 selected")).toBeTruthy();
  await fireEvent.press(screen.getByLabelText("Done"));
  expect(screen.queryByText("2 selected")).toBeNull();
});

test("a wide view shows the places and columns that sort", async () => {
  mockBackend = fakeBackend({
    "/home/u": [
      entry("/home/u", "a.log", { size: 5 }),
      entry("/home/u", "b.log", { size: 9 }),
    ],
    "/": [entry("/", "etc", { type: "directory" })],
  });
  await show();
  expect(screen.queryByLabelText("Home")).toBeNull();
  await fireEvent(screen.getByTestId("files"), "layout", {
    nativeEvent: { layout: { x: 0, y: 0, width: 1000, height: 700 } },
  });
  const names = () =>
    screen.getAllByText(/\.log$/).map((n) => n.props.children as string);
  expect(names()).toEqual(["a.log", "b.log"]);
  await fireEvent.press(screen.getByLabelText("Size"));
  await fireEvent.press(screen.getByLabelText("Size"));
  expect(names()).toEqual(["b.log", "a.log"]);
  await fireEvent.press(screen.getByLabelText("Root"));
  await act(async () => {});
  expect(screen.getByText("etc")).toBeTruthy();
});

test("what a protocol can't do is not offered", async () => {
  mockBackend = {
    ...fakeBackend({ "/home/u": [entry("/home/u", "old.log")] }),
    copy: null,
    chmod: null,
  };
  await show();
  await fireEvent.press(screen.getByLabelText("More for old.log"));
  const labels = screen
    .getAllByRole("menuitem")
    .map((m) => m.props.accessibilityLabel);
  expect(labels).toEqual(expect.arrayContaining(["Rename", "Move to"]));
  for (const gone of ["Copy to", "Copy", "Permissions"]) {
    expect(labels).not.toContain(gone);
  }
});
