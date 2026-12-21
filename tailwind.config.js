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

// Classes from before core's tokens, only for screens that still use them.
// Don't use them in new code. The last step of the redesign deletes this.
const legacy = {
  colors: {
    "accent-brand": withAlpha("--accent-brand"),
    // Text safe versions, see textTokens in src/constants/theme-tokens.ts.
    "accent-text": withAlpha("--accent-text"),
    "warning-text": withAlpha("--warning-text"),
    "success-text": withAlpha("--success-text"),
    "destructive-text": withAlpha("--destructive-text"),
    "accent-foreground": withAlpha("--accent-foreground"),
    "primary-foreground": withAlpha("--primary-foreground"),
    background: withAlpha("--background"),
    foreground: withAlpha("--foreground"),
    card: {
      DEFAULT: withAlpha("--card"),
      foreground: withAlpha("--card-foreground"),
    },
    popover: {
      DEFAULT: withAlpha("--popover"),
      foreground: withAlpha("--popover-foreground"),
    },
    secondary: {
      DEFAULT: withAlpha("--secondary"),
      foreground: withAlpha("--secondary-foreground"),
    },
    muted: {
      DEFAULT: withAlpha("--muted"),
      foreground: withAlpha("--muted-foreground"),
    },
    sidebar: withAlpha("--sidebar"),
    destructive: withAlpha("--destructive"),
    warning: withAlpha("--warning"),
    success: withAlpha("--success"),
    "terminal-bg": withAlpha("--terminal-bg"),
    border: withAlpha("--border"),
    input: withAlpha("--input"),
    ring: withAlpha("--ring"),
    surface: {
      DEFAULT: withAlpha("--surface"),
      dim: withAlpha("--surface-dim"),
    },
    chart: {
      1: withAlpha("--chart-1"),
      2: withAlpha("--chart-2"),
      3: withAlpha("--chart-3"),
      4: withAlpha("--chart-4"),
      5: withAlpha("--chart-5"),
    },
  },
  // Classic type scale: 10 labels, 11 meta, 12 body, 13 row titles,
  // 14 headings, 17 screen titles.
  fontSize: {
    "2xs": ["10px", "14px"],
    meta: ["11px", "15px"],
    xs: ["12px", "16px"],
    row: ["13px", "17px"],
    sm: ["14px", "20px"],
    "screen-title": ["17px", "22px"],
  },
  // Square corners. Only dots, avatars and spinners use rounded-full.
  borderRadius: {
    none: "0px",
    sm: "0px",
    DEFAULT: "0px",
    md: "0px",
    lg: "0px",
    xl: "0px",
    full: "9999px",
  },
};

module.exports = {
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  darkMode: "class",
  theme: {
    extend: {
      colors: { ...legacy.colors, ...colors },
      spacing: { ...spacing, ...pxOf(group("sizes")) },
      borderWidth: { DEFAULT: `${token("line-width")}px` },
      borderRadius: {
        ...legacy.borderRadius,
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
        // Legacy: the app's text was monospace.
        sans: ["JetBrainsMono", "monospace"],
      },
      fontSize: {
        ...legacy.fontSize,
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
    },
  },
  plugins: [],
};
