// Android 15 breaks lines by the ink of the letters instead of their advance.
// React Native still measures the old way, so a label like "App lock" got a
// box too narrow for its own text and lost the last word. This makes every
// TextView break lines the way it was measured.
const { AndroidConfig, withAndroidStyles } = require("@expo/config-plugins");

const STYLE = "TermixTextView";

function setTextStyle(styles) {
  const text = AndroidConfig.Styles.assignStylesValue(styles, {
    add: true,
    parent: {
      name: STYLE,
      parent: "@android:style/Widget.Material.TextView",
    },
    name: "android:useBoundsForWidth",
    value: "false",
    targetApi: "35",
  });
  return AndroidConfig.Styles.assignStylesValue(text, {
    add: true,
    parent: AndroidConfig.Styles.getAppThemeGroup(),
    name: "android:textViewStyle",
    value: `@style/${STYLE}`,
  });
}

module.exports = (config) =>
  withAndroidStyles(config, (config) => {
    config.modResults = setTextStyle(config.modResults);
    return config;
  });
module.exports.setTextStyle = setTextStyle;
