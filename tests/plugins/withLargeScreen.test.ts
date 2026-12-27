const config = require("../../app.json").expo;
const {
  measureOwnDisplay,
  mergeConfigChanges,
  optionalFeatures,
} = require("../../plugins/withLargeScreen");

test("the large screen plugin is registered", () => {
  expect(config.plugins).toContain("./plugins/withLargeScreen.js");
});

test("window change flags are added once and the old ones stay", () => {
  const out = mergeConfigChanges("keyboard|orientation|screenSize");
  expect(out.split("|")).toEqual([
    "keyboard",
    "orientation",
    "screenSize",
    "smallestScreenSize",
    "layoutDirection",
  ]);
  expect(mergeConfigChanges(out)).toBe(out);
});

test("an empty value gets the flags", () => {
  expect(mergeConfigChanges(undefined)).toBe(
    "smallestScreenSize|layoutDirection",
  );
});

test("density changes restart the activity", () => {
  expect(mergeConfigChanges("keyboard|density|screenSize")).toBe(
    "keyboard|screenSize|smallestScreenSize|layoutDirection",
  );
});

test("implied hardware is optional, so devices without it still get the app", () => {
  const manifest = optionalFeatures({
    "uses-feature": [
      {
        $: {
          "android:name": "android.hardware.camera",
          "android:required": "true",
        },
      },
      { $: { "android:name": "android.hardware.wifi" } },
      { $: { "android:name": "android.hardware.touchscreen" } },
    ],
  });
  const features = manifest["uses-feature"].map(
    (f: { $: Record<string, string> }) => f.$,
  );
  expect(features).toContainEqual({
    "android:name": "android.hardware.touchscreen",
  });
  for (const name of [
    "android.hardware.camera",
    "android.hardware.camera.autofocus",
    "android.hardware.wifi",
    "android.hardware.screen.portrait",
    "android.hardware.screen.landscape",
  ]) {
    const entries = features.filter(
      (f: Record<string, string>) => f["android:name"] === name,
    );
    expect(entries).toEqual([
      {
        "android:name": name,
        "android:required": "false",
        "tools:node": "replace",
      },
    ]);
  }
});

test("the activity measures for the display it is on", () => {
  const source =
    "class MainActivity : ReactActivity() {\n  override fun onCreate() {}\n}\n";
  const out = measureOwnDisplay(source);
  expect(out).toContain("initDisplayMetrics(this)");
  expect(out).toContain("override fun onConfigurationChanged");
  expect(out).toContain("override fun onCreate() {}");
  expect(measureOwnDisplay(out)).toBe(out);
});

test("a template it does not know fails the build", () => {
  expect(() => measureOwnDisplay("class Other {}")).toThrow("MainActivity");
});
