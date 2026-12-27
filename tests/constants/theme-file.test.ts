import {
  THEME_FILE_MAX_BYTES,
  THEME_FORMAT,
  cleanColor,
  cleanFont,
  cleanShadow,
  parseThemeFile,
} from "@/constants/theme-file";
import { cleanAccent } from "@/constants/accent";
import { TOKEN_ALIASES } from "@/constants/theme-tokens";

const file = (tokens: unknown, extra = {}) => ({
  format: THEME_FORMAT,
  name: "Mine",
  base: "dark",
  tokens,
  ...extra,
});

test("colors are hex or rgb, everything else is dropped", () => {
  expect(cleanColor("#ABC")).toBe("#aabbcc");
  expect(cleanColor(" #11223344 ")).toBe("#11223344");
  expect(cleanColor("rgb(1, 2, 3)")).toBe("#010203");
  expect(cleanColor("rgba(255 255 255 / 50%)")).toBe("#ffffff80");
  for (const bad of ["red", "url(x)", "rgb(300,0,0)", "#12", "var(--x)", 5])
    expect(cleanColor(bad)).toBeNull();
});

test("an accent has no alpha", () => {
  expect(cleanAccent("#F59145")).toBe("#f59145");
  expect(cleanAccent("#f5914580")).toBeNull();
  expect(cleanAccent(null)).toBeNull();
});

test("fonts and shadows are rebuilt from plain parts", () => {
  expect(cleanFont("Inter, 'Noto Sans', sans-serif")).toBe(
    '"Inter", "Noto Sans", sans-serif',
  );
  expect(cleanFont("x;}body{color:red")).toBeNull();
  expect(cleanFont("url(evil)")).toBeNull();
  expect(cleanShadow("0 4 12 0 #00000080")).toBe("0 4 12 0 #00000080");
  expect(cleanShadow("0 999 12 0 #000")).toBe("0 40 12 0 #000000");
  expect(cleanShadow("0 4 12 0 url(x)")).toBeNull();
});

test("known tokens are cleaned and clamped, unknown ones dropped", () => {
  const parsed = parseThemeFile(
    file({ content: "#FFF", "radius-control": 9999, nope: "#fff", fg: "red" }),
  );
  if (!parsed.ok) throw new Error(parsed.error);
  expect(parsed.theme.tokens.content).toBe("#ffffff");
  expect(parsed.theme.tokens["radius-control"]).toBeLessThan(100);
  expect(parsed.dropped.sort()).toEqual(["fg", "nope"]);
});

test("an old token name lands on the new one", () => {
  for (const [old, name] of TOKEN_ALIASES) {
    const parsed = parseThemeFile(file({ [old]: "#123456" }));
    if (!parsed.ok) throw new Error(parsed.error);
    expect(Object.keys(parsed.theme.tokens)).toEqual([name]);
  }
});

test("files that can't be read say why", () => {
  const error = (input: unknown) => {
    const parsed = parseThemeFile(input);
    return parsed.ok ? null : parsed.error;
  };
  expect(error("{")).toBe("not-json");
  expect(error([])).toBe("not-object");
  expect(error({ tokens: {} })).toBe("bad-format");
  expect(error(file({}, { format: 0 }))).toBe("bad-format");
  expect(error(file({}, { format: THEME_FORMAT + 1 }))).toBe("newer-format");
  expect(error(file({}, { name: "x".repeat(THEME_FILE_MAX_BYTES) }))).toBe(
    "too-big",
  );
  expect(error(" ".repeat(THEME_FILE_MAX_BYTES + 1))).toBe("too-big");
});

test("control characters leave the name, an unknown base is dark", () => {
  const parsed = parseThemeFile(
    file({}, { name: "\u0007 My theme ", base: "pink", author: "Me" }),
  );
  expect(parsed).toMatchObject({
    ok: true,
    theme: { name: "My theme", base: "dark", author: "Me" },
  });
});
