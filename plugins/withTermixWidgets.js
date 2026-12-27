const {
  IOSConfig,
  withDangerousMod,
  withEntitlementsPlist,
  withInfoPlist,
  withXcodeProject,
} = require("@expo/config-plugins");
const fs = require("fs");
const path = require("path");

/**
 * withTermixWidgets - wires the home-screen widgets into the native projects.
 *
 * Android needs nothing here: the providers, layouts and receiver entries live
 * in `modules/termix-widgets/android` and reach the app through normal Gradle
 * library-manifest merging.
 *
 * iOS needs a real app-extension target, which this plugin creates on every
 * prebuild:
 *
 *   1. copies the versioned SwiftUI sources into `ios/<target>/`
 *   2. writes the extension's entitlements (App Group membership)
 *   3. adds the App Group to the main app and records its id in Info.plist
 *   4. creates the WidgetKit target, its build phases and build settings, and
 *      embeds the product in the app
 *   5. adds the Shortcuts actions to the app target too, since iOS runs them
 *      there, and turns on Live Activities
 *
 * Options (all optional):
 *   appGroupIdentifier  defaults to `group.<bundleId>.widgets`
 *   targetName          defaults to "TermixWidgetsExtension"
 *   deploymentTarget    defaults to "16.4", the app's minimum
 */

// Must not collide with the TermixWidgets pod (the module bridge): the app does
// `import TermixWidgets`, and a target of the same name shadows the pod with the
// extension's iOS 16 module.
const DEFAULT_TARGET_NAME = "TermixWidgetsExtension";
const DEFAULT_DEPLOYMENT_TARGET = "16.4";
const APP_GROUP_INFO_KEY = "TermixWidgetsAppGroup";
const APP_GROUP_ENTITLEMENT = "com.apple.security.application-groups";
const APP_GROUP_BUILD_SETTING = "TERMIX_WIDGETS_APP_GROUP";

/** Where the native sources live in the repo. */
const MODULE_DIR = path.join("modules", "termix-widgets", "ios");
/** `shared` is in the pod as well, `intents` in the app target as well. */
const EXTENSION_SOURCE_DIRS = ["widget", "shared", "intents"].map((dir) =>
  path.join(MODULE_DIR, dir),
);
const APP_SOURCE_DIRS = ["intents", "app"].map((dir) =>
  path.join(MODULE_DIR, dir),
);

/** Paths of the files right in these folders. */
function filesIn(projectRoot, dirs) {
  return dirs.flatMap((dir) => {
    const from = path.join(projectRoot, dir);
    if (!fs.existsSync(from)) {
      throw new Error(`[withTermixWidgets] Sources are missing at ${dir}.`);
    }
    return fs
      .readdirSync(from)
      .map((file) => path.join(from, file))
      .filter((file) => fs.statSync(file).isFile());
  });
}

function resolveOptions(config, props = {}) {
  const bundleIdentifier = config.ios?.bundleIdentifier;
  if (!bundleIdentifier) {
    throw new Error(
      "[withTermixWidgets] ios.bundleIdentifier must be set in app.json before the widget target can be created.",
    );
  }

  return {
    targetName: props.targetName || DEFAULT_TARGET_NAME,
    deploymentTarget: props.deploymentTarget || DEFAULT_DEPLOYMENT_TARGET,
    appGroupIdentifier:
      props.appGroupIdentifier || `group.${bundleIdentifier}.widgets`,
    bundleIdentifier,
    widgetBundleIdentifier: `${bundleIdentifier}.widgets`,
  };
}

/** Copies the versioned widget sources into the generated iOS project. */
const withWidgetSources = (config, options) =>
  withDangerousMod(config, [
    "ios",
    async (config) => {
      const { platformProjectRoot, projectRoot } = config.modRequest;
      const targetDir = path.join(platformProjectRoot, options.targetName);
      const appDir = path.join(
        platformProjectRoot,
        config.modRequest.projectName,
      );

      fs.mkdirSync(targetDir, { recursive: true });
      const copy = (dirs, to) => {
        for (const file of filesIn(projectRoot, dirs)) {
          fs.copyFileSync(file, path.join(to, path.basename(file)));
        }
      };
      copy(EXTENSION_SOURCE_DIRS, targetDir);
      copy(APP_SOURCE_DIRS, appDir);

      // The extension's own entitlements: App Group membership is what lets it
      // read the snapshot the app writes.
      const entitlements = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">',
        '<plist version="1.0">',
        "<dict>",
        `\t<key>${APP_GROUP_ENTITLEMENT}</key>`,
        "\t<array>",
        `\t\t<string>${options.appGroupIdentifier}</string>`,
        "\t</array>",
        "</dict>",
        "</plist>",
        "",
      ].join("\n");

      fs.writeFileSync(
        path.join(targetDir, `${options.targetName}.entitlements`),
        entitlements,
        "utf8",
      );

      return config;
    },
  ]);

/** Adds the App Group to the main app so it can write the snapshot. */
const withAppGroupEntitlement = (config, options) =>
  withEntitlementsPlist(config, (config) => {
    const existing = config.modResults[APP_GROUP_ENTITLEMENT];
    const groups = Array.isArray(existing) ? existing : [];
    if (!groups.includes(options.appGroupIdentifier)) {
      groups.push(options.appGroupIdentifier);
    }
    config.modResults[APP_GROUP_ENTITLEMENT] = groups;
    return config;
  });

/** Records the App Group id so the native module can find the container. */
const withAppGroupInfoPlist = (config, options) =>
  withInfoPlist(config, (config) => {
    config.modResults[APP_GROUP_INFO_KEY] = options.appGroupIdentifier;
    config.modResults.NSSupportsLiveActivities = true;
    return config;
  });

/** Compiles the Shortcuts actions into the app itself. */
const withAppIntents = (config) =>
  withXcodeProject(config, (config) => {
    const project = config.modResults;
    const { projectName, projectRoot } = config.modRequest;
    const target = IOSConfig.XcodeUtils.getApplicationNativeTarget({
      project,
      projectName,
    });
    for (const file of filesIn(projectRoot, APP_SOURCE_DIRS)) {
      const filepath = `${projectName}/${path.basename(file)}`;
      if (project.hasFile(filepath)) continue;
      config.modResults = IOSConfig.XcodeUtils.addBuildSourceFileToGroup({
        filepath,
        groupName: projectName,
        project,
        targetUuid: target.uuid,
      });
    }
    // Xcode reads the actions out of a target only when it links this.
    project.addFramework("AppIntents.framework", { target: target.uuid });
    return config;
  });

/**
 * Creates a PBXBuildFile for a file reference that already exists in a group,
 * so the Sources phase and the navigator share one reference instead of each
 * creating its own (duplicates confuse Xcode's "duplicate output" checks).
 */
function addBuildFileForReference(project, fileRefUuid, basename, phaseName) {
  const buildFileUuid = project.generateUuid();
  const section = project.hash.project.objects.PBXBuildFile;
  section[buildFileUuid] = {
    isa: "PBXBuildFile",
    fileRef: fileRefUuid,
    fileRef_comment: basename,
  };
  section[`${buildFileUuid}_comment`] = `${basename} in ${phaseName}`;
  return { value: buildFileUuid, comment: `${basename} in ${phaseName}` };
}

/**
 * Adds the ExtractAppIntentsMetadata phase Xcode generates for targets that
 * declare AppIntents types.
 *
 * `xcode` cannot express the native phase, so this is the shell-script form of
 * the same step: it runs the SDK's appintentsmetadataprocessor over the
 * target's Swift sources and writes Metadata.appintents into the built product.
 * Without it the widget's host picker has nothing to query.
 */
function addAppIntentsMetadataPhase(project, target, targetName) {
  const lines = [
    "set -e",
    // The processor moved between Xcode versions; try both homes and skip
    // quietly rather than failing the build on a toolchain that lacks it.
    'PROCESSOR="$DEVELOPER_DIR/usr/bin/appintentsmetadataprocessor"',
    'if [ ! -x "$PROCESSOR" ]; then',
    '  PROCESSOR="$TOOLCHAIN_DIR/usr/bin/appintentsmetadataprocessor"',
    "fi",
    'if [ ! -x "$PROCESSOR" ]; then',
    '  echo "note: appintentsmetadataprocessor not found, skipping"',
    "  exit 0",
    "fi",
    `SOURCES=$(find "$SRCROOT/${targetName}" -name "*.swift")`,
    'ARCH="${ARCHS%% *}"',
    'TRIPLE="${ARCH}-${LLVM_TARGET_TRIPLE_VENDOR:-apple}-${LLVM_TARGET_TRIPLE_OS_VERSION:-ios$IPHONEOS_DEPLOYMENT_TARGET}${LLVM_TARGET_TRIPLE_SUFFIX}"',
    `run() { "$PROCESSOR" --toolchain-dir "$TOOLCHAIN_DIR" --module-name "${targetName}" --sdk-root "$SDKROOT" --xcode-version "$XCODE_PRODUCT_BUILD_VERSION" --platform-family "$PLATFORM_FAMILY_NAME" --deployment-target "$IPHONEOS_DEPLOYMENT_TARGET" --output "$TARGET_BUILD_DIR/$UNLOCALIZED_RESOURCES_FOLDER_PATH" "$@" --source-files $SOURCES; }`,
    // Xcode 27 requires --target-triple; older processors reject it.
    'run --target-triple "$TRIPLE" || run',
  ];

  project.addBuildPhase(
    [],
    "PBXShellScriptBuildPhase",
    "ExtractAppIntentsMetadata",
    target.uuid,
    {
      shellPath: "/bin/sh",
      shellScript: lines.join("\n"),
    },
  );
}

/** Applies build settings to every configuration of a target. */
function applyBuildSettings(project, target, settings) {
  const configurations = project.pbxXCBuildConfigurationSection();
  const listUuid = target.pbxNativeTarget.buildConfigurationList;
  const lists = project.pbxXCConfigurationList();
  const buildConfigurations = lists[listUuid]?.buildConfigurations ?? [];

  for (const entry of buildConfigurations) {
    const configuration = configurations[entry.value];
    if (!configuration || typeof configuration !== "object") continue;
    configuration.buildSettings = {
      ...configuration.buildSettings,
      ...settings,
    };
  }
}

/** Creates the WidgetKit extension target inside the Xcode project. */
const withWidgetTarget = (config, options) =>
  withXcodeProject(config, (config) => {
    const project = config.modResults;
    const { targetName } = options;

    // A re-run must not create the target twice. xcode stores the name
    // quoted, so check both forms.
    if (
      project.pbxTargetByName(targetName) ??
      project.pbxTargetByName(`"${targetName}"`)
    ) {
      return config;
    }

    const swiftFiles = filesIn(
      config.modRequest.projectRoot,
      EXTENSION_SOURCE_DIRS,
    )
      .map((file) => path.basename(file))
      .filter((file) => file.endsWith(".swift"))
      .sort();

    if (swiftFiles.length === 0) {
      throw new Error(
        "[withTermixWidgets] No Swift sources found for the widget target.",
      );
    }

    const entitlementsFile = `${targetName}.entitlements`;
    const groupFiles = [...swiftFiles, "Info.plist", entitlementsFile];

    // Group: makes the sources visible (and resolvable) under ios/<target>/.
    const group = project.addPbxGroup(groupFiles, targetName, targetName);
    const mainGroup = project.getFirstProject().firstProject.mainGroup;
    project.addToPbxGroup(group.uuid, mainGroup);

    // A freshly generated Expo project has no dependency sections; xcode's
    // addTarget silently skips the app → extension dependency when they are
    // missing, which would leave the embed phase racing the extension build.
    const objects = project.hash.project.objects;
    objects.PBXTargetDependency = objects.PBXTargetDependency ?? {};
    objects.PBXContainerItemProxy = objects.PBXContainerItemProxy ?? {};

    // Target: also creates the embed phase in the app and the dependency.
    const target = project.addTarget(
      targetName,
      "app_extension",
      targetName,
      options.widgetBundleIdentifier,
    );

    const sourcesPhase = project.addBuildPhase(
      [],
      "PBXSourcesBuildPhase",
      "Sources",
      target.uuid,
    );
    project.addBuildPhase(
      [],
      "PBXResourcesBuildPhase",
      "Resources",
      target.uuid,
    );
    project.addBuildPhase(
      // Implicit module linking usually covers these, but AppIntents metadata
      // extraction is fragile without an explicit link: without it the host
      // picker in "Edit Widget" spins on "Loading..." and dismisses.
      ["WidgetKit.framework", "SwiftUI.framework", "AppIntents.framework"],
      "PBXFrameworksBuildPhase",
      "Frameworks",
      target.uuid,
    );

    // Xcode adds this phase to any target containing AppIntents types. It emits
    // the Metadata.appintents bundle that describes HostOptionQuery to the
    // system; the configuration picker cannot resolve its options without it.
    addAppIntentsMetadataPhase(project, target, targetName);

    // Compile exactly the Swift files, reusing the group's file references.
    const swiftBasenames = new Set(swiftFiles);
    for (const child of group.pbxGroup.children) {
      const basename = String(child.comment ?? "");
      if (!swiftBasenames.has(basename)) continue;
      sourcesPhase.buildPhase.files.push(
        addBuildFileForReference(project, child.value, basename, "Sources"),
      );
    }

    applyBuildSettings(project, target, {
      ASSETCATALOG_COMPILER_GENERATE_SWIFT_ASSET_SYMBOL_EXTENSIONS: "NO",
      CLANG_ENABLE_MODULES: "YES",
      CODE_SIGN_ENTITLEMENTS: `"${targetName}/${entitlementsFile}"`,
      // EAS provisions this target's profile from the appExtensions entry in
      // app.json and fills in the specifier itself.
      CODE_SIGN_STYLE: "Manual",
      CURRENT_PROJECT_VERSION: `"${config.ios?.buildNumber ?? "1"}"`,
      GENERATE_INFOPLIST_FILE: "NO",
      INFOPLIST_FILE: `"${targetName}/Info.plist"`,
      IPHONEOS_DEPLOYMENT_TARGET: `"${options.deploymentTarget}"`,
      LD_RUNPATH_SEARCH_PATHS: `"$(inherited) @executable_path/Frameworks @executable_path/../../Frameworks"`,
      MARKETING_VERSION: `"${config.version ?? "1.0.0"}"`,
      PRODUCT_BUNDLE_IDENTIFIER: `"${options.widgetBundleIdentifier}"`,
      PRODUCT_NAME: `"$(TARGET_NAME)"`,
      SKIP_INSTALL: "YES",
      SWIFT_EMIT_LOC_STRINGS: "YES",
      SWIFT_VERSION: "5.0",
      // Drives AppIntents metadata generation. Without these the widget's
      // host picker has nothing to query and dismisses itself.
      ENABLE_APPINTENTS_DEPLOYMENT_AWARE_PROCESSING: "YES",
      APPINTENTS_DEPLOYMENT_POSTPROCESSING: "YES",
      // Must be set here: xcodeproj mods run last-registered-first, so a later
      // mod would run before this target exists.
      ...(config.ios?.appleTeamId
        ? { DEVELOPMENT_TEAM: config.ios.appleTeamId }
        : {}),
      TARGETED_DEVICE_FAMILY: `"1,2"`,
      // Consumed by the extension's Info.plist so the App Group id is defined
      // in exactly one place.
      [APP_GROUP_BUILD_SETTING]: `"${options.appGroupIdentifier}"`,
    });

    return config;
  });

const withTermixWidgets = (config, props = {}) => {
  const options = resolveOptions(config, props);

  config = withAppGroupEntitlement(config, options);
  config = withAppGroupInfoPlist(config, options);
  config = withWidgetSources(config, options);
  config = withWidgetTarget(config, options);
  config = withAppIntents(config);

  return config;
};

module.exports = withTermixWidgets;
