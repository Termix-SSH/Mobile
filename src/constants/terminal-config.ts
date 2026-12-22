import { TerminalConfig } from "@/types";

/** A phone terminal before the user or the host changes anything. */
export const MOBILE_DEFAULT_TERMINAL_CONFIG: Partial<TerminalConfig> = {
  cursorBlink: true,
  cursorStyle: "block",
  fontSize: 14,
  fontFamily: "CaskaydiaCove NFM",
  letterSpacing: 0,
  ligatures: true,
  lineHeight: 1,
  theme: "termix",
  scrollback: 10000,
  bellStyle: "none",
  rightClickSelectsWord: false,
  fastScrollModifier: "alt",
  fastScrollSensitivity: 5,
  minimumContrastRatio: 1,
  backspaceMode: "normal",
  agentForwarding: false,
  environmentVariables: [],
  startupSnippetId: null,
  autoMosh: false,
  moshCommand: "mosh-server new -s -l LANG=en_US.UTF-8",
  customThemeColors: null,
  linkClickBehavior: "confirm",
  haptics: true,
  optionAsMeta: false,
  doubleTapTab: false,
};

/**
 * What a host's terminal look is on the server until someone sets it. A host
 * value equal to one of these means the host never set it, so the phone's own
 * setting is used instead.
 */
export const HOST_LOOK_DEFAULTS = {
  theme: "termix",
  cursorBlink: true,
  cursorStyle: "bar",
  fontSize: 14,
  fontFamily: "Caskaydia Cove Nerd Font Mono",
  scrollback: 10000,
  letterSpacing: 0,
  lineHeight: 1,
  bellStyle: "none",
  customThemeColors: null,
} as const;
