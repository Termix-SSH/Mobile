import fs from "node:fs";
import path from "node:path";

// Core sits next to the app in the workspace, not in CI.
const core = path.join(__dirname, "../../Termix/src");
const maybe = fs.existsSync(core) ? test : test.skip;

const COPIES: [name: string, app: string, core: string, from: string][] = [
  [
    "the secret rules of the command history",
    "core/command-secrets.ts",
    "types/command-secrets.ts",
    "/**",
  ],
  [
    "the working directory command",
    "core/transport/local/shell-cwd.ts",
    "backend/features/ssh-terminal/shell-cwd.ts",
    "/**",
  ],
  [
    "the terminal themes",
    "constants/terminal-themes.ts",
    "ui/features/ssh-terminal/look/theme-palettes.ts",
    "export const TERMINAL_THEMES",
  ],
];

/** The code from a marker on, without spacing, so formatting can't differ. */
function code(file: string, from: string) {
  const source = fs.readFileSync(file, "utf8");
  const start = source.indexOf(from);
  expect(start).toBeGreaterThanOrEqual(0);
  return source.slice(start).replace(/\s+/g, "");
}

maybe.each(COPIES)("%s match core", (_name, own, theirs, from) => {
  expect(code(path.join(__dirname, "../src", own), from)).toBe(
    code(path.join(core, theirs), from),
  );
});
