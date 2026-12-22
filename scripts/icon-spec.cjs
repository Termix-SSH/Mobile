// Shared by generate-icons.mjs and verify-app-icons.cjs so the two agree.

const core = require("../src/constants/core-tokens.json");

function token(name, base) {
  return core.tokens.find((t) => t.name === name)[base];
}

const BRAND = {
  // The dark frame color, behind the mark on every icon.
  tile: token("frame", "dark"),
  white: "#ffffff",
  accent: token("accent", "dark"),
  // Accent as gray for the tinted iOS icon.
  tintedAccent: "#a6a6a6",
  // The light splash: light frame, with the white parts drawn in the text color.
  lightTile: token("frame", "light"),
  ink: token("fg", "light"),
};

// Visual bounds of the glyph inside assets/brand/logo.svg (1024 units).
const GLYPH = { x0: 227, y0: 244, x1: 797, y1: 824 };

// Android adaptive icons: 108dp layers, content kept in the center 66dp.
// We keep the glyph inside a circle of that diameter so round masks never
// clip it, with a little margin.
const SAFE_CIRCLE = 66 / 108;
const SAFE_MARGIN = 0.94;

// Android status bar icon: 24dp with the glyph inside the center 20dp.
const NOTIFICATION_DENSITIES = {
  mdpi: 24,
  hdpi: 36,
  xhdpi: 48,
  xxhdpi: 72,
  xxxhdpi: 96,
};
const NOTIFICATION_FILL = 20 / 24;

const OUT = {
  icon: "assets/images/icon.png",
  iosDark: "assets/images/ios-dark.png",
  iosTinted: "assets/images/ios-tinted.png",
  adaptive: "assets/images/adaptive-icon.png",
  monochrome: "assets/images/adaptive-monochrome.png",
  splash: "assets/images/splash-icon.png",
  splashLight: "assets/images/splash-icon-light.png",
  notificationDir: "assets/images/notification",
};

module.exports = {
  BRAND,
  GLYPH,
  SAFE_CIRCLE,
  SAFE_MARGIN,
  NOTIFICATION_DENSITIES,
  NOTIFICATION_FILL,
  OUT,
};
