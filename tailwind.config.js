/** @type {import('tailwindcss').Config} */

const { platformSelect } = require("nativewind/theme");
const core = require("./src/constants/core-tokens.json");

// Maps a CSS variable holding an "R G B" triplet to a Tailwind color that
// supports the /<alpha-value> opacity modifier (e.g. bg-accent/10).
const withAlpha = (variable) => `rgb(var(${variable}) / <alpha-value>)`;

// Core's tokens under their own names, as in core's src/ui/theme.css:
// bg-content, text-fg-dim, border-line, rounded-card, h-control, text-normal.
const token = (name) => core.tokens.find((t) => t.name === name).dark;
const group = (name) => core.tokens.filter((t) => t.group === name);
const pxOf = (tokens, name = (t) => t.name) =>
  Object.fromEntries(tokens.map((t) => [name(t), `${t.dark}px`]));
const lineHeight = token("line-height");
const text = (name) => [
  `${token(`font-${name}`)}px`,
  `${Math.round(token(`font-${name}`) * lineHeight)}px`,
];

const colors = Object.fromEntries(
  core.tokens
    .filter((t) => t.kind === "color")
    .map((t) => [t.name, withAlpha(`--${t.name}`)]),
);
// The one color that is see through.
colors.overlay = "rgb(var(--overlay) / var(--overlay-alpha))";

// The five spacing steps in px. NativeWind's own p-4 is 14 px, core's is 16.
const spacing = pxOf(group("spacing"), (t) => t.name.replace("space-", ""));

// Only token values exist: Tailwind's own scales are off, so p-5, text-sm,
// rounded-lg or bg-red-500 make nothing. Layout classes keep their values.
module.exports = {
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  darkMode: "class",
  theme: {
    colors: { transparent: "transparent", ...colors },
    spacing: { 0: "0px", ...spacing, ...pxOf(group("sizes")) },
    borderWidth: { 0: "0px", DEFAULT: `${token("line-width")}px` },
    borderRadius: {
      control: "var(--radius-control)",
      card: "var(--radius-card)",
      pane: "var(--radius-pane)",
      pill: "var(--radius-pill)",
    },
    fontFamily: {
      mono: ["JetBrainsMono", "monospace"],
      ui: platformSelect({
        ios: "System",
        android: "sans-serif",
        default: "System",
      }),
    },
    fontSize: {
      small: text("small"),
      normal: text("normal"),
      medium: text("medium"),
      large: text("large"),
      title: text("title"),
    },
    fontWeight: {
      normal: String(token("weight-normal")),
      strong: String(token("weight-strong")),
    },
    lineHeight: {},
    letterSpacing: {},
    boxShadow: {},
  },
  plugins: [],
};
