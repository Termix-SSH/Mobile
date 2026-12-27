import crypto from "crypto";
import fs from "fs";
import os from "os";
import path from "path";

const { build, readTexts } = require("../../scripts/store/listing.cjs");
const { run, waitingRelease } = require("../../scripts/store/release.cjs");
const { withMobileVersion } = require("../../scripts/store/core-notes.cjs");
const { jwt } = require("../../scripts/store/api.cjs");

const link = (kind: string, version: string, file: string) =>
  `[${kind} (${version})](https://github.com/Termix-SSH/Mobile/releases/download/v${version}/${file})`;
const notes = (version: string) =>
  [
    "### Fixed",
    "",
    "- APK (2.1.0) stays in text",
    "",
    `| **AArch64** | [DMG](https://github.com/Termix-SSH/Termix/releases/download/v26.12.2/a.dmg) | ${link("APK", version, "termix_android.apk")} | ${link("IPA", version, "termix_ios.ipa")} |`,
  ].join("\n");

describe("core notes", () => {
  test("only the mobile links change", () => {
    expect(withMobileVersion(notes("2.1.0"), "2.2.0")).toBe(notes("2.2.0"));
  });

  test("a second run changes nothing", () => {
    expect(withMobileVersion(notes("2.2.0"), "2.2.0")).toBe(notes("2.2.0"));
  });
});

describe("listing", () => {
  let dir: string;
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "listing-"));
  });
  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

  const put = (file: string, text = "x") => {
    const full = path.join(dir, file);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, text);
  };
  const ART = [
    "header-3840x1646.png",
    "search-3840x2560.png",
    "feature-1024x500.png",
  ];
  const root = () => {
    put("app.json", JSON.stringify({ expo: { version: "2.2.0" } }));
    for (const f of [
      "description",
      "short_description",
      "subtitle",
      "keywords",
      "promotional_text",
    ])
      put(`store/listing/en-US/${f}.txt`, `${f} text\n`);
    put("fastlane/metadata/android/en-US/changelogs/20200.txt", "New\n");
    put("fastlane/metadata/android/en-US/images/icon.png");
    for (const f of ART) put(`store/art/${f}`, "repo");
    return dir;
  };

  test("the texts in the repo fit both stores", () => {
    const { texts, problems } = readTexts();
    expect(problems).toEqual([]);
    for (const text of Object.values(texts))
      expect(text).not.toMatch(/[\u2013\u2014]/);
  });

  test("text over a store's limit stops the run", () => {
    root();
    put("store/listing/en-US/keywords.txt", "k".repeat(101));
    put("store/listing/en-US/subtitle.txt", "a <b> c");
    fs.rmSync(path.join(dir, "store/listing/en-US/description.txt"));
    const { problems } = readTexts(dir);
    expect(problems).toHaveLength(3);
    expect(problems.join()).toMatch(/101 characters, 100 fit/);
  });

  test("text, pictures and videos land where fastlane looks", () => {
    root();
    const media = path.join(dir, "media");
    for (const set of ["iphone", "iphone-medium", "ipad", "iphone-duo"])
      put(`media/ios/${set}/01-hosts.png`);
    put("media/ios/iphone/preview.mp4");
    put("media/ios/ipad/preview.mp4");
    for (const set of ["phone", "tablet-7", "tablet-10"])
      for (const n of ["01-hosts", "02-terminal"])
        put(`media/android/${set}/${n}.png`);
    const out = path.join(dir, "out");
    expect(build({ out, media, root: dir })).toEqual({
      version: "2.2.0",
      problems: [],
    });
    const has = (f: string) => fs.existsSync(path.join(out, f));
    expect(
      [
        "apple/metadata/en-US/release_notes.txt",
        "apple/metadata/en-US/description.txt",
        "apple/screenshots/en-US/iphone-duo-01-hosts.png",
        "apple/previews/en-US/IPHONE_67-preview.mp4",
        "apple/previews/en-US/IPHONE_61-preview.mp4",
        "apple/previews/en-US/IPAD_PRO_3GEN_129-preview.mp4",
        "play/en-US/full_description.txt",
        "play/en-US/changelogs/default.txt",
        "apple/art/header.png",
        "apple/art/search.png",
        "play/en-US/images/icon.png",
        "play/en-US/images/featureGraphic.png",
        "play/en-US/images/sevenInchScreenshots/02-terminal.png",
      ].filter((f) => !has(f)),
    ).toEqual([]);
    // Empty takes the old video off the Play page.
    expect(
      fs.readFileSync(path.join(out, "play/en-US/video.txt"), "utf8"),
    ).toBe("");
  });

  test("the art of a Store Media run wins over the one in the repo", () => {
    root();
    const out = path.join(dir, "out");
    const media = path.join(dir, "media");
    const feature = () =>
      fs.readFileSync(
        path.join(out, "play/en-US/images/featureGraphic.png"),
        "utf8",
      );
    build({ out, root: dir });
    expect(feature()).toBe("repo");
    for (const f of ART) put(`media/art/${f}`, "fresh");
    build({ out, media, root: dir });
    expect(feature()).toBe("fresh");
  });

  test("a missing picture set stops the run", () => {
    root();
    const { problems } = build({
      out: path.join(dir, "out"),
      media: path.join(dir, "media"),
      root: dir,
    });
    expect(problems).toContain("no pictures for iphone");
    expect(problems).toContain("phone has 0 pictures, Play takes 2 to 8");
  });
});

describe("release", () => {
  const files = [
    "termix_android.apk",
    "termix_ios.ipa",
    "termix_sbom.cdx.json",
  ];
  const draft = {
    id: 7,
    tag_name: "v2.2.0",
    draft: true,
    prerelease: false,
    assets: files.map((name) => ({ name })),
  };

  function world(apple: string, play: string, options: any = {}) {
    const calls: { path: string; method: string; body: any }[] = [];
    const releases = options.releases ?? [draft];
    const gh = jest.fn(async (url: string, o: any = {}) => {
      if (o.method) {
        calls.push({ path: url, method: o.method, body: o.body });
        return {};
      }
      if (url.endsWith("Mobile/releases?per_page=50")) return releases;
      if (url.endsWith("Mobile/releases/latest"))
        return { tag_name: options.latest ?? "v2.1.0" };
      if (url.endsWith("Termix/releases/latest"))
        return { id: 1, tag_name: "v27.1.0", body: notes("2.1.0") };
      if (url.includes("Triage-Bot/issues")) return options.issues ?? [];
      throw new Error(`unexpected ${url}`);
    });
    const release = jest.fn();
    return {
      calls,
      release,
      go: (command: string) =>
        run(command, {
          apple: { state: async () => apple, release },
          play: { state: async () => play },
          gh,
          log: () => {},
        }),
    };
  }
  const published = (w: ReturnType<typeof world>) =>
    w.calls.filter((c) => c.path.endsWith("/Mobile/releases/7"));

  test("betas and SSH engine builds are not waiting", () => {
    expect(
      waitingRelease([
        { ...draft, prerelease: true },
        { ...draft, tag_name: "termix-ssh-v0.4.6" },
        { ...draft, draft: false },
      ]),
    ).toBeNull();
  });

  test.each([
    ["review", "approved"],
    ["approved", "review"],
    ["approved", "none"],
    ["rejected", "approved"],
    ["unknown (NEW_STATE)", "approved"],
  ])("go live stops with %s and %s", async (apple, play) => {
    const w = world(apple, play);
    await expect(w.go("go-live")).rejects.toThrow("not approved in both");
    expect(w.release).not.toHaveBeenCalled();
    expect(w.calls).toEqual([]);
  });

  test("go live releases on Apple and asks for the Play tap", async () => {
    const w = world("approved", "approved");
    await w.go("go-live");
    expect(w.release).toHaveBeenCalledWith("2.2.0");
    expect(published(w)).toEqual([]);
    expect(w.calls[0].body.body).toContain("Tap Publish in Play Console");
  });

  test("status never releases anything", async () => {
    const w = world("approved", "approved");
    await w.go("status");
    expect(w.release).not.toHaveBeenCalled();
    expect(published(w)).toEqual([]);
  });

  test("one live store does not publish on GitHub", async () => {
    const w = world("live", "approved");
    await w.go("status");
    expect(published(w)).toEqual([]);
  });

  test("both live publishes on GitHub and closes the issue", async () => {
    const issue = {
      number: 3,
      title: "Mobile 2.2.0 in the stores",
      body: "<!-- releasing approved -->",
    };
    const w = world("live", "live", { issues: [issue] });
    await w.go("status");
    expect(published(w)[0].body).toEqual({ draft: false, make_latest: "true" });
    expect(w.calls.at(-1)!.body.state).toBe("closed");
  });

  test("a draft with a file missing stays a draft", async () => {
    const w = world("live", "live", {
      releases: [{ ...draft, assets: [{ name: files[0] }] }],
    });
    await w.go("status");
    expect(published(w)).toEqual([]);
  });

  test("the same state is told once", async () => {
    const issue = {
      number: 3,
      title: "Mobile 2.2.0 in the stores",
      body: "x\n\n<!-- review review -->",
    };
    const w = world("review", "review", { issues: [issue] });
    await w.go("status");
    expect(w.calls).toEqual([]);
  });

  test("core's notes follow the newest mobile release with no draft waiting", async () => {
    const w = world("none", "none", { releases: [], latest: "v2.2.0" });
    await w.go("status");
    expect(w.calls).toEqual([
      {
        path: "/repos/Termix-SSH/Termix/releases/1",
        method: "PATCH",
        body: { body: notes("2.2.0") },
      },
    ]);
  });
});

test("Apple gets a token it can verify", () => {
  const { privateKey, publicKey } = crypto.generateKeyPairSync("ec", {
    namedCurve: "P-256",
  });
  const [head, claims, signature] = jwt(
    { alg: "ES256" },
    { a: 1 },
    privateKey,
    {
      dsaEncoding: "ieee-p1363",
    },
  ).split(".");
  expect(
    crypto.verify(
      "sha256",
      Buffer.from(`${head}.${claims}`),
      { key: publicKey, dsaEncoding: "ieee-p1363" },
      Buffer.from(signature, "base64url"),
    ),
  ).toBe(true);
});
