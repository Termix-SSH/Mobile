const {
  withAndroidManifest,
  withInfoPlist,
  withMainActivity,
} = require("@expo/config-plugins");

const EXTRA_CONFIG_CHANGES = ["smallestScreenSize", "layoutDirection"];

// React Native keeps the old density when the activity handles the change, so
// text gets cut off and taps land in the wrong place. Let Android restart it.
const DROPPED_CONFIG_CHANGES = ["density"];

const IPAD_ORIENTATIONS = [
  "UIInterfaceOrientationPortrait",
  "UIInterfaceOrientationPortraitUpsideDown",
  "UIInterfaceOrientationLandscapeLeft",
  "UIInterfaceOrientationLandscapeRight",
];

// Permissions and libraries imply these, and Play then hides the app from
// devices without them (Chromebooks, cars, tablets, XR). None are needed.
const OPTIONAL_FEATURES = [
  "android.hardware.camera",
  "android.hardware.camera.autofocus",
  "android.hardware.wifi",
  "android.hardware.screen.portrait",
  "android.hardware.screen.landscape",
];

/** Marks implied hardware features as not required, replacing any earlier entries. */
function optionalFeatures(manifest) {
  const others = (manifest["uses-feature"] || []).filter(
    (f) => !OPTIONAL_FEATURES.includes(f.$["android:name"]),
  );
  // replace, so a library asking for the feature can't make it required again
  manifest.$ = {
    ...manifest.$,
    "xmlns:tools": "http://schemas.android.com/tools",
  };
  manifest["uses-feature"] = [
    ...others,
    ...OPTIONAL_FEATURES.map((name) => ({
      $: {
        "android:name": name,
        "android:required": "false",
        "tools:node": "replace",
      },
    })),
  ];
  return manifest;
}

// React Native sizes text by the phone's own screen, so on another display (DeX,
// an external monitor) letters were cut off. This hands it the screen the
// window is on. It goes back to the phone's when the display turns, so that is
// checked after each layout.
const OWN_DISPLAY = `
  private fun useOwnDisplay() {
    com.facebook.react.uimanager.DisplayMetricsHolder.initDisplayMetrics(this)
  }

  private fun checkDisplay() {
    val used = com.facebook.react.uimanager.DisplayMetricsHolder.getScreenDisplayMetrics().density
    if (used != resources.displayMetrics.density) useOwnDisplay()
  }

  override fun onContentChanged() {
    super.onContentChanged()
    useOwnDisplay()
    val root = window.decorView
    root.viewTreeObserver.addOnGlobalLayoutListener { root.post { checkDisplay() } }
  }

  override fun onConfigurationChanged(newConfig: android.content.res.Configuration) {
    super.onConfigurationChanged(newConfig)
    useOwnDisplay()
  }
`;

const ACTIVITY_START = "class MainActivity : ReactActivity() {\n";

/** Makes the activity measure for the display its window is on. */
function measureOwnDisplay(source) {
  if (source.includes("useOwnDisplay")) return source;
  if (!source.includes(ACTIVITY_START)) {
    throw new Error("withLargeScreen: MainActivity looks different now");
  }
  return source.replace(ACTIVITY_START, ACTIVITY_START + OWN_DISPLAY);
}

/** Adds config change flags, keeping the others except density. */
function mergeConfigChanges(current) {
  const parts = (current || "")
    .split("|")
    .filter((flag) => flag && !DROPPED_CONFIG_CHANGES.includes(flag));
  for (const flag of EXTRA_CONFIG_CHANGES) {
    if (!parts.includes(flag)) parts.push(flag);
  }
  return parts.join("|");
}

/**
 * Tablets, foldables and resizable windows. The activity handles window
 * changes itself so folding or resizing never restarts a session. iPad windows
 * can be resized (Stage Manager) and use every orientation.
 */
const withLargeScreen = (config) => {
  config = withAndroidManifest(config, (config) => {
    optionalFeatures(config.modResults.manifest);
    const app = config.modResults.manifest.application?.[0];
    const activity = app?.activity?.find(
      (a) => a.$["android:name"] === ".MainActivity",
    );
    if (app) app.$["android:resizeableActivity"] = "true";
    if (activity) {
      activity.$["android:configChanges"] = mergeConfigChanges(
        activity.$["android:configChanges"],
      );
      activity.$["android:resizeableActivity"] = "true";
    }
    return config;
  });

  config = withMainActivity(config, (config) => {
    config.modResults.contents = measureOwnDisplay(config.modResults.contents);
    return config;
  });

  config = withInfoPlist(config, (config) => {
    config.modResults.UIRequiresFullScreen = false;
    config.modResults["UISupportedInterfaceOrientations~ipad"] =
      IPAD_ORIENTATIONS;
    return config;
  });

  return config;
};

module.exports = withLargeScreen;
module.exports.mergeConfigChanges = mergeConfigChanges;
module.exports.measureOwnDisplay = measureOwnDisplay;
module.exports.optionalFeatures = optionalFeatures;
