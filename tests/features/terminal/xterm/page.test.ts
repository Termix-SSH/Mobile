import { buildXtermPage } from "@/features/terminal/xterm/page/build";

jest.mock("@/ui/motion", () => ({ reduceMotionOn: () => false }));

const colors = new Proxy({} as any, { get: (_t, k) => `#${String(k)}` });
const assets = { xtermJs: "", xtermCss: "", fitAddonJs: "" };
const page = (over: Partial<Parameters<typeof buildXtermPage>[0]> = {}) =>
  buildXtermPage({
    assets,
    config: {},
    colors,
    fontFamily: "monospace",
    fontSize: 14,
    accent: "#336699",
    ...over,
  });

test("the settings of the terminal reach the page", () => {
  const html = page({
    config: { scrollback: 500, doubleTapTab: true, ligatures: false },
    fontFamily: "FiraCode Nerd Font Mono",
  });
  expect(html).toContain("scrollback: 500,");
  expect(html).toContain("const doubleTapTab = true;");
  expect(html).toContain('font-feature-settings: "liga" 0, "calt" 0;');
  expect(html).toContain("Fira Code");
  expect(page()).toContain("const doubleTapTab = false;");
});

test("the nerd font is embedded only when it was loaded", () => {
  expect(page()).not.toContain("@font-face");
  expect(page({ assets: { ...assets, nerdFontBase64: "QUJD" } })).toContain(
    "data:font/ttf;base64,QUJD",
  );
});

test("the script of the page parses", () => {
  const html = page();
  const script = html.slice(
    html.lastIndexOf("<script>") + "<script>".length,
    html.lastIndexOf("</script>"),
  );
  expect(script).toContain("terminalReady");
  expect(() => new Function(script)).not.toThrow();
});
