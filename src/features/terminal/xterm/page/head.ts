import type { TerminalThemeColors } from "@/constants/terminal-themes";

/** Everything up to the script: xterm itself and the page styles. */
export const pageHead = ({
  assets,
  nerdFontFace,
  themeColors,
  fontFamily,
  liga,
}: {
  assets: { xtermJs: string; xtermCss: string; fitAddonJs: string };
  nerdFontFace: string;
  themeColors: TerminalThemeColors;
  fontFamily: string;
  liga: number;
}) => `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Terminal</title>
  <style>${assets.xtermCss}</style>
  <script>${assets.xtermJs}</script>
  <script>${assets.fitAddonJs}</script>
  <style>
    ${nerdFontFace}

    body {
      margin: 0;
      padding: 4px 4px 0 4px;
      background-color: ${themeColors.background};
      font-family: ${fontFamily};
      overflow: hidden;
      width: 100vw;
      height: 100vh;
      box-sizing: border-box;
    }

    /* Padding lives on body, not #terminal: the fit addon derives the row
       count from #terminal's height but subtracts .xterm's padding (which is
       0), so any padding here would not be accounted for and the bottom row
       would be clipped. No bottom padding: the row count is floored, so up to
       a cell of slack already sits below the last row. */
    #terminal {
      width: 100%;
      height: 100%;
      margin: 0;
      box-sizing: border-box;
    }

    .xterm {
      width: 100% !important;
      height: 100% !important;
    }

    .xterm-viewport {
      width: 100% !important;
      height: 100% !important;
      overflow: hidden !important;
      -webkit-overflow-scrolling: auto;
    }

    /* Disable native touch-scrolling of the embedded terminal at the source.
       The terminal is scroll-driven exclusively by JS (synthetic WheelEvent →
       viewport.scrollTop). Without this, iOS WKWebView / Android WebView's
       native touch scroll of .xterm-viewport bubbles to the page when the
       (alternate) buffer is at its top, scrolling the whole WebView instead of
       the terminal. */
    html, body, #terminal, .xterm, .xterm-viewport, .xterm-screen {
      touch-action: none;
      -webkit-touch-action: none;
      -ms-touch-action: none;
    }

    .xterm {
      font-feature-settings: "liga" ${liga}, "calt" ${liga};
      text-rendering: optimizeLegibility;
      -webkit-font-smoothing: antialiased;
      -moz-osx-font-smoothing: grayscale;
    }

    .xterm .xterm-screen {
      font-family: ${fontFamily} !important;
      font-variant-ligatures: ${liga ? "contextual" : "none"};
    }

    .xterm .xterm-screen .xterm-char {
      font-feature-settings: "liga" ${liga}, "calt" ${liga};
    }

    .xterm .xterm-viewport::-webkit-scrollbar {
      width: 8px;
      background: transparent;
    }
    .xterm .xterm-viewport::-webkit-scrollbar-thumb {
      background: ${themeColors.brightBlack};
      border-radius: 4px;
    }
    .xterm .xterm-viewport::-webkit-scrollbar-thumb:hover {
      background: ${themeColors.white};
    }
    .xterm .xterm-viewport {
      scrollbar-width: thin;
      scrollbar-color: ${themeColors.brightBlack} transparent;
    }
    * {
      -webkit-tap-highlight-color: transparent;
      -webkit-touch-callout: none;
    }
    /* Native selection fights the custom touch selection, so turn it off. */
    html, body, #terminal, .xterm {
      user-select: none;
      -webkit-user-select: none;
      -ms-user-select: none;
      -moz-user-select: none;
    }

    input, textarea, [contenteditable], .xterm-helper-textarea {
      position: absolute !important;
      left: -9999px !important;
      top: -9999px !important;
      width: 1px !important;
      height: 1px !important;
      opacity: 0 !important;
      pointer-events: none !important;
      color: transparent !important;
      background: transparent !important;
      border: none !important;
      outline: none !important;
      caret-color: transparent !important;
      -webkit-text-fill-color: transparent !important;
    }

  </style>
</head>
<body>
  <div id="terminal"></div>

  <script>
`;
