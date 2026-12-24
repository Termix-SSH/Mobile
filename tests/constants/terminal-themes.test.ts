import { TERMINAL_THEMES } from "@/constants/terminal-themes";

test("every theme has a name and all 16 colors", () => {
  for (const theme of Object.values(TERMINAL_THEMES)) {
    expect(theme.name).toBeTruthy();
    for (const key of [
      "background",
      "foreground",
      "black",
      "red",
      "green",
      "yellow",
      "blue",
      "magenta",
      "cyan",
      "white",
      "brightBlack",
      "brightRed",
      "brightGreen",
      "brightYellow",
      "brightBlue",
      "brightMagenta",
      "brightCyan",
      "brightWhite",
    ] as const) {
      expect(theme.colors[key]).toMatch(/^#[0-9a-f]{6}$/i);
    }
  }
});

test("white text is not white on the light background", () => {
  const { background, white, brightWhite } = TERMINAL_THEMES.termixLight.colors;
  expect(background).toBe("#ffffff");
  // About 4.5 to 1 or better against the background.
  for (const color of [white, brightWhite])
    expect(parseInt(color!.slice(1, 3), 16)).toBeLessThan(0x78);
});
