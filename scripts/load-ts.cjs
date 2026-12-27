// Loads a TypeScript file in plain node, with the local files it imports.
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

/** The file behind an import, as .ts, .tsx or .json. */
function resolveFile(from, id, alias) {
  const base = id.startsWith("@/")
    ? path.join(alias, id.slice(2))
    : path.resolve(path.dirname(from), id);
  const plain = base.replace(/\.js$/, "");
  const found = [base, `${plain}.ts`, `${plain}.tsx`].find(
    (file) => fs.existsSync(file) && fs.statSync(file).isFile(),
  );
  if (!found) throw new Error(`${from}: can't find ${id}`);
  return found;
}

/** `alias` is the folder "@/" stands for. */
function loadTs(file, alias, seen = new Map()) {
  if (seen.has(file)) return seen.get(file).exports;
  const mod = { exports: {} };
  seen.set(file, mod);
  const source = fs.readFileSync(file, "utf8");
  if (file.endsWith(".json")) {
    mod.exports = JSON.parse(source);
    return mod.exports;
  }
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  });
  const local = (id) =>
    id.startsWith(".") || id.startsWith("@/")
      ? loadTs(resolveFile(file, id, alias), alias, seen)
      : require(id);
  new Function("module", "exports", "require", outputText)(
    mod,
    mod.exports,
    local,
  );
  return mod.exports;
}

module.exports = { loadTs };
