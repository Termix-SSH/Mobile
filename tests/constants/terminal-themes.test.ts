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

test("text colors are readable on the light background", () => {
  const colors = TERMINAL_THEMES.termixLight.colors;
  const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((at) => {
      const c = parseInt(hex.slice(at, at + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  for (const name of [
    "Red",
    "Green",
    "Yellow",
    "Blue",
    "Magenta",
    "Cyan",
  ] as const)
    for (const key of [
      name.toLowerCase() as Lowercase<typeof name>,
      `bright${name}`,
    ] as const)
      expect(1.05 / (luminance(colors[key]!) + 0.05)).toBeGreaterThan(3);
});
