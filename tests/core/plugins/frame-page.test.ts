import core from "@/constants/core-tokens.json";
import { BUILTIN_THEMES } from "@/constants/theme";
import {
  buildFramePage,
  framePolicy,
  frameThemeCss,
} from "@/core/plugins/frame-page";
import type { FrameBoot } from "@/core/plugins/frame-protocol";

const origin = "https://termix.example";

function boot(extra: Partial<FrameBoot> = {}): FrameBoot {
  return {
    summary: { id: "alerts", name: "Alerts" },
    code: "export function activate() {}",
    css: null,
    locales: {},
    view: { view: "alerts" },
    theme: { id: "dark", mode: "dark" },
    themeCss: "html.dark{}",
    basePath: "",
    ...extra,
  };
}

function bootFrom(html: string): FrameBoot {
  const start = html.indexOf("window.__termixFrameBoot=");
  const end = html.indexOf(";</script>", start);
  return JSON.parse(
    html.slice(start + "window.__termixFrameBoot=".length, end),
  );
}

test("the page can't reach the network or run outside scripts", () => {
  const policy = framePolicy(origin);
  expect(policy).toContain("default-src 'none'");
  expect(policy).toContain("connect-src blob: data:");
  expect(policy).toContain("script-src 'unsafe-inline' blob:");
  expect(policy).toContain(`img-src ${origin} data: blob:`);
  expect(policy).toContain("frame-src 'none'");
  expect(policy).toContain("form-action 'none'");
  expect(policy).not.toMatch(/https?:\/\/(?!termix\.example)/);
});

test("boot data survives plugin code that tries to close the script tag", () => {
  const sep = String.fromCharCode(0x2028);
  const code = `const a = "</script><script>alert(1)</script>${sep}";`;
  const html = buildFramePage({
    script: "console.log('</script>')",
    origin,
    boot: boot({ code, basePath: "/termix" }),
  });
  // Only the two script tags the page itself writes, plus nothing injected.
  expect(html.match(/<script>/g)).toHaveLength(2);
  expect(html).not.toContain(sep);
  expect(bootFrom(html).code).toBe(code);
  expect(html).toContain('<meta name="termix-base-path" content="/termix">');
  expect(html).toContain('<html class="dark">');
});

test("theme tokens become the CSS variables core sets in a frame", () => {
  const { tokens } = BUILTIN_THEMES.dracula;
  const css = frameThemeCss({ id: "dark", mode: "dark" }, tokens);
  expect(css).toContain("html.dark{");
  for (const [name, token] of Object.entries(core.frameTokens)) {
    expect(css).toContain(`--${name}:`);
    expect(css).toContain(`--tmx-${token}:`);
  }
  expect(css).toContain(`--background:${tokens.content};`);
  expect(css).toContain(`--tmx-radius-control:${tokens["radius-control"]}px;`);
  expect(css).toContain("color-scheme:dark;");
  expect(css).toContain("html.dark .bg-background");
  expect(css).toContain("{--field:var(--tmx-field)}");
  expect(css).not.toMatch(/undefined|NaN/);
  // A theme id can't break out of its selector.
  expect(frameThemeCss({ id: "x}body{", mode: "light" }, tokens)).toContain(
    "html.xbody{",
  );
});
