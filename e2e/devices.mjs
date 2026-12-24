// What the runner needs from a phone: install the app, hand it a file, read a
// file back and keep logs when something fails.
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";

const APP = "com.karmaa.termix";

const run = (command, args) =>
  execFileSync(command, args, { encoding: "utf8", maxBuffer: 1 << 28 });

/** Never fails the run, for tidying up and collecting logs. */
function attemptTo(work) {
  try {
    work();
  } catch (error) {
    console.error(error.message);
  }
}

export function android() {
  const adb = (...args) => run("adb", args);
  const shell = (line) => adb("shell", line);
  return {
    prepare(apk) {
      adb("wait-for-device");
      for (const scale of [
        "window_animation_scale",
        "transition_animation_scale",
        "animator_duration_scale",
      ]) {
        shell(`settings put global ${scale} 0`);
      }
      // A slow emulator shows "isn't responding" over the app.
      shell("settings put global hide_error_dialogs 1");
      if (apk) adb("install", "-r", "-g", apk);
    },
    reset() {
      // A launcher that hung while booting keeps its dialog over the app.
      shell("am force-stop com.google.android.apps.nexuslauncher");
      shell("rm -f /sdcard/Download/e2e-* /sdcard/Documents/e2e-*");
      shell("settings put system accelerometer_rotation 0");
      shell("settings put system user_rotation 0");
    },
    putUpload(name, text) {
      shell(`printf %s '${text}' > '/sdcard/Download/${name}'`);
    },
    // The first download asks for a folder and the flow picks Documents.
    readDownload(_host, name) {
      return shell(
        `cat '/sdcard/Documents/${name}' 2>/dev/null || true`,
      ).trim();
    },
    clearLogs() {
      attemptTo(() => adb("logcat", "-c"));
    },
    saveState(dir) {
      attemptTo(() =>
        writeFileSync(path.join(dir, "device.log"), adb("logcat", "-d")),
      );
      attemptTo(() =>
        writeFileSync(
          path.join(dir, "end.png"),
          execFileSync("adb", ["exec-out", "screencap", "-p"], {
            maxBuffer: 1 << 26,
          }),
        ),
      );
    },
  };
}

export function ios() {
  const simctl = (...args) => run("xcrun", ["simctl", ...args]);
  const container = (app, kind) =>
    simctl("get_app_container", "booted", app, kind).trim();
  // "On My iPhone" in the Files app. iCloud and Photos have a folder of the
  // same name, so the app group is found by its id.
  const groupId = (group) => {
    const plist = ".com.apple.mobile_container_manager.metadata.plist";
    try {
      return run("plutil", [
        "-extract",
        "MCMMetadataIdentifier",
        "raw",
        path.join(group, plist),
      ]).trim();
    } catch {
      return "";
    }
  };
  const shared = () => {
    const udid = /\(([0-9A-F-]{36})\) \(Booted\)/.exec(
      simctl("list", "devices", "booted"),
    )?.[1];
    const groups = path.join(
      homedir(),
      "Library/Developer/CoreSimulator/Devices",
      udid ?? "",
      "data/Containers/Shared/AppGroup",
    );
    const local = readdirSync(groups)
      .map((id) => path.join(groups, id))
      .find(
        (group) =>
          groupId(group) === "group.com.apple.FileProvider.LocalStorage",
      );
    if (!local) throw new Error(`No Files folder under ${groups}`);
    return path.join(local, "File Provider Storage");
  };
  let since = new Date();
  return {
    prepare(app) {
      if (app) simctl("install", "booted", app);
    },
    reset() {
      attemptTo(() =>
        rmSync(path.join(shared(), "e2e-upload.txt"), { force: true }),
      );
    },
    putUpload(name, text) {
      writeFileSync(path.join(shared(), name), text);
    },
    readDownload(host, name) {
      const file = path.join(
        container(APP, "data"),
        "Documents",
        "Termix",
        host,
        name,
      );
      try {
        return readFileSync(file, "utf8").trim();
      } catch {
        return "";
      }
    },
    clearLogs() {
      since = new Date();
    },
    saveState(dir) {
      const minutes = Math.ceil((Date.now() - since.getTime()) / 60000) + 1;
      attemptTo(() =>
        writeFileSync(
          path.join(dir, "device.log"),
          simctl(
            "spawn",
            "booted",
            "log",
            "show",
            "--style",
            "compact",
            "--last",
            `${minutes}m`,
            "--predicate",
            'process == "Termix"',
          ),
        ),
      );
      attemptTo(() =>
        simctl("io", "booted", "screenshot", path.join(dir, "end.png")),
      );
    },
  };
}
