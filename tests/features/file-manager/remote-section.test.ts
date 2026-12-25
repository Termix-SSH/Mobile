import {
  readRemote,
  writeRemote,
} from "@/features/file-manager/remote-section";
import { flattenPluginSettings } from "@/core/api/compat/api-compat";
import { firstRemoteProtocol } from "@/features/file-manager/remote";

const host = (settings: object, login?: object) =>
  ({
    pluginSettings: { "file-manager": settings },
    protocolAuth: login ? { webdav: login } : {},
  }) as any;

test("a WebDAV host reads into the form and writes back", () => {
  const value = readRemote(
    "webdav",
    host(
      { enableWebdav: true, webdavPort: 0, webdavPath: "/dav" },
      { authType: "direct", username: "me" },
    ),
  );
  expect(value).toMatchObject({
    port: "",
    user: "me",
    password: "",
    webdavHttps: true,
    webdavPath: "/dav",
  });
  const payload: any = {};
  writeRemote("webdav", { ...value, webdavPath: " /x " }, payload);
  expect(payload.pluginSettingsPatch["file-manager"]).toEqual({
    webdavPort: 0,
    webdavHttps: true,
    webdavPath: "/x",
    webdavAllowSelfSigned: false,
  });
  expect(payload.fileLogins.webdav).toEqual({
    authType: "direct",
    username: "me",
    password: "",
  });
});

test("two protocols on one host keep each other's settings", () => {
  const payload: any = {};
  writeRemote("ftp", readRemote("ftp", null), payload);
  writeRemote("smb", readRemote("smb", null), payload);
  expect(payload.pluginSettingsPatch["file-manager"]).toMatchObject({
    ftpPort: 21,
    ftpSecure: "none",
    smbPort: 445,
  });
});

test("a saved login picked on the web is never overwritten", () => {
  const payload: any = {};
  writeRemote(
    "webdav",
    readRemote("webdav", host({}, { authType: "credential", credentialId: 4 })),
    payload,
  );
  expect(payload.fileLogins).toBeUndefined();
});

test("the switches come from the file manager settings, when the server has them", () => {
  const on = flattenPluginSettings(host({ enableSmb: true, enableFtp: false }));
  expect(on).toMatchObject({ enableSmb: true, enableFtp: false });
  expect(firstRemoteProtocol(on)).toBe("smb");
  expect(
    flattenPluginSettings(host({ enableFileManager: true })),
  ).not.toHaveProperty("enableFtp");
});
