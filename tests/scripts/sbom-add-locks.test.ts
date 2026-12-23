const { addLocks } = require("../../scripts/sbom-add-locks.cjs");

const cargo = `
[[package]]
name = "serde"
version = "1.0.0"
source = "registry+https://github.com/rust-lang/crates.io-index"

[[package]]
name = "our-engine"
version = "0.1.0"
`;

const npm = JSON.stringify({
  packages: {
    "node_modules/@scope/b": { version: "2.0.0", dev: true },
  },
});

describe("sbom-add-locks", () => {
  it("adds crates and npm packages once", () => {
    const out = addLocks({ components: [] }, [
      { file: "rust/Cargo.lock", text: cargo },
      { file: "rust/Cargo.lock", text: cargo },
      { file: "package-lock.json", text: npm },
    ]);
    expect(out.components.map((c: { purl: string }) => c.purl)).toEqual([
      "pkg:cargo/serde@1.0.0",
      "pkg:npm/%40scope/b@2.0.0",
    ]);
  });
});
