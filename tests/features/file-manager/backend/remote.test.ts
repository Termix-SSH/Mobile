import { openRemoteBackend } from "@/features/file-manager/backend/relay";
import { ApiError } from "@/core/api/errors";

jest.mock("@/features/file-manager/backend/local-io", () => ({}));

const lost = () => new ApiError("SMB connection not established", 400);

function setup(list: jest.Mock) {
  const files = {
    connectRemote: jest.fn(async () => {}),
    listSSHFiles: list,
    deleteSSHItem: jest.fn(async () => ({})),
    uploadWhole: jest.fn(async () => {}),
    disconnectSSH: jest.fn(async () => {}),
  };
  const remote = jest.fn(() => files);
  const client = { api: { files: { remote } } } as any;
  return { client, files, remote };
}

const rows = async (_sid: string, path: string) => ({ path, files: [] });

test("opens a session on the protocol and hides what it can't do", async () => {
  const { client, files, remote } = setup(jest.fn(rows));
  const backend = await openRemoteBackend(client, "smb", 7);
  expect(remote).toHaveBeenCalledWith("smb");
  expect(files.connectRemote).toHaveBeenCalledWith(
    expect.stringMatching(/^fm-smb-7-/),
    7,
  );
  expect(backend).toMatchObject({
    copy: null,
    chmod: null,
    symlink: null,
    trash: null,
  });
});

test("a session the server dropped is opened again once", async () => {
  const list = jest.fn(rows).mockRejectedValueOnce(lost());
  const { client, files } = setup(list);
  const backend = await openRemoteBackend(client, "smb", 7);
  await expect(backend.list("/media")).resolves.toMatchObject({
    path: "/media",
  });
  expect(files.connectRemote).toHaveBeenCalledTimes(2);

  list.mockRejectedValue(lost());
  await expect(backend.list("/media")).rejects.toThrow("not established");
  expect(files.connectRemote).toHaveBeenCalledTimes(3);
});

test("other errors reach the screen with the server's words", async () => {
  const list = jest
    .fn(rows)
    .mockRejectedValue(new ApiError("The folder has too many files", 422));
  const { client, files } = setup(list);
  const backend = await openRemoteBackend(client, "ftp", 7);
  await expect(backend.list("/")).rejects.toThrow("too many files");
  expect(files.connectRemote).toHaveBeenCalledTimes(1);
});

test("uploads go in one piece and never resume", async () => {
  const { client, files } = setup(jest.fn(rows));
  const backend = await openRemoteBackend(client, "webdav", 7);
  await backend.upload("/tmp/a", "/docs", "a.txt", { offset: 50 });
  expect(files.uploadWhole).toHaveBeenCalledWith(
    expect.any(String),
    "/docs",
    "a.txt",
    "/tmp/a",
    { offset: 50 },
  );
  expect(await backend.uploadedBytes("/docs", "a.txt")).toBe(0);
});
