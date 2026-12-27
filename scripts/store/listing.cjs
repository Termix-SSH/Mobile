// The store listing: text in store/listing, update notes in the F-Droid
// changelog folder, pictures and videos from a Store Media run.
//   listing.cjs check
//   listing.cjs build --out <dir> [--media <store-media folder>]
//   listing.cjs pull --out <dir>      what the stores show now
const fs = require("node:fs");
const path = require("node:path");
const { versionCode } = require("../fdroid.cjs");
const { APPLE_APP, appleClient, playClient } = require("./api.cjs");

const ROOT = path.resolve(__dirname, "../..");
const LOCALE = "en-US";

// Text file, longest allowed, and where fastlane wants it for each store.
const TEXTS = [
  {
    file: "description",
    max: 4000,
    apple: "description",
    play: "full_description",
  },
  { file: "short_description", max: 80, play: "short_description" },
  { file: "subtitle", max: 30, apple: "subtitle" },
  { file: "keywords", max: 100, apple: "keywords" },
  { file: "promotional_text", max: 170, apple: "promotional_text" },
];
const NOTES_MAX = 500;

// Store Media folders and what each store calls them. fastlane tells Apple's
// screenshots apart by size, and videos by the name in the file.
const APPLE_SETS = ["iphone", "iphone-medium", "ipad", "iphone-duo"];
const APPLE_VIDEOS = {
  iphone: ["IPHONE_67", "IPHONE_61"],
  ipad: ["IPAD_PRO_3GEN_129"],
};
const PLAY_SETS = {
  phone: "phoneScreenshots",
  "tablet-7": "sevenInchScreenshots",
  "tablet-10": "tenInchScreenshots",
};

function readTexts(root = ROOT) {
  const { version } = JSON.parse(
    fs.readFileSync(path.join(root, "app.json"), "utf8"),
  ).expo;
  const problems = [];
  const read = (file, max) => {
    if (!fs.existsSync(file)) {
      problems.push(`${path.relative(root, file)} is missing`);
      return "";
    }
    const text = fs.readFileSync(file, "utf8").trim();
    const name = path.relative(root, file);
    if (!text) problems.push(`${name} is empty`);
    if (text.length > max)
      problems.push(`${name} has ${text.length} characters, ${max} fit`);
    if (/[<>]/.test(text))
      problems.push(`${name} has < or >, Apple refuses it`);
    return text;
  };
  const texts = Object.fromEntries(
    TEXTS.map(({ file, max }) => [
      file,
      read(path.join(root, "store/listing", LOCALE, `${file}.txt`), max),
    ]),
  );
  const notes = read(
    path.join(
      root,
      "fastlane/metadata/android",
      LOCALE,
      "changelogs",
      `${versionCode(version)}.txt`,
    ),
    NOTES_MAX,
  );
  return { version, texts, notes, problems };
}

function write(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${text}\n`);
}

function files(dir, pattern) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => pattern.test(f))
    .sort();
}

function copy(from, to) {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
}

function build({ out, media, root = ROOT }) {
  const { version, texts, notes, problems } = readTexts(root);
  const apple = path.join(out, "apple");
  const play = path.join(out, "play", LOCALE);

  for (const { file, apple: a, play: p } of TEXTS) {
    if (a) write(path.join(apple, "metadata", LOCALE, `${a}.txt`), texts[file]);
    if (p) write(path.join(play, `${p}.txt`), texts[file]);
  }
  write(path.join(apple, "metadata", LOCALE, "release_notes.txt"), notes);
  write(path.join(play, "changelogs/default.txt"), notes);
  // Empty on purpose: it takes the video off the Play page.
  fs.writeFileSync(path.join(play, "video.txt"), "");
  copy(
    path.join(root, "fastlane/metadata/android", LOCALE, "images/icon.png"),
    path.join(play, "images/icon.png"),
  );
  // Store Media makes these again. Without them the ones in the repo go out.
  const fresh = media && path.join(media, "art");
  const art =
    fresh && fs.existsSync(fresh) ? fresh : path.join(root, "store/art");
  for (const [file, to] of [
    ["header-3840x1646.png", path.join(apple, "art/header.png")],
    ["search-3840x2560.png", path.join(apple, "art/search.png")],
    ["feature-1024x500.png", path.join(play, "images/featureGraphic.png")],
  ])
    copy(path.join(art, file), to);

  if (media) {
    for (const set of APPLE_SETS) {
      const dir = path.join(media, "ios", set);
      const shots = files(dir, /\.png$/);
      if (!shots.length) problems.push(`no pictures for ${set}`);
      for (const f of shots)
        copy(
          path.join(dir, f),
          path.join(apple, "screenshots", LOCALE, `${set}-${f}`),
        );
      const videos = files(dir, /\.(mp4|mov|m4v)$/);
      if (APPLE_VIDEOS[set] && !videos.length)
        problems.push(`no preview video for ${set}`);
      for (const type of APPLE_VIDEOS[set] ?? [])
        for (const f of videos)
          copy(
            path.join(dir, f),
            path.join(apple, "previews", LOCALE, `${type}-${f}`),
          );
    }
    for (const [set, folder] of Object.entries(PLAY_SETS)) {
      const dir = path.join(media, "android", set);
      const shots = files(dir, /\.png$/);
      if (shots.length < 2 || shots.length > 8)
        problems.push(`${set} has ${shots.length} pictures, Play takes 2 to 8`);
      for (const f of shots)
        copy(path.join(dir, f), path.join(play, "images", folder, f));
    }
  }
  return { version, problems };
}

async function pull(out) {
  const save = (file, value) =>
    write(
      path.join(out, file),
      typeof value === "string" ? value : JSON.stringify(value, null, 2),
    );

  if (process.env.ASC_KEY) {
    const { call } = appleClient();
    const { data: infos } = await call(
      `/v1/apps/${APPLE_APP}/appInfos?include=appInfoLocalizations`,
    );
    const { data: versions } = await call(
      `/v1/apps/${APPLE_APP}/appStoreVersions?filter[platform]=IOS&limit=3`,
    );
    save("apple/art-slots.json", await call("/v1/appAssetLibraryRefData"));
    save(
      "apple/versions.json",
      versions.map((v) => v.attributes),
    );
    for (const info of infos) {
      const { data } = await call(
        `/v1/appInfos/${info.id}/appInfoLocalizations`,
      );
      for (const l of data)
        save(
          `apple/info-${info.attributes.state}-${l.attributes.locale}.json`,
          l.attributes,
        );
    }
    const { data: texts } = await call(
      `/v1/appStoreVersions/${versions[0].id}/appStoreVersionLocalizations`,
    );
    for (const l of texts) {
      const base = `apple/${l.attributes.locale}`;
      save(`${base}/text.json`, l.attributes);
      const sets = {};
      for (const kind of ["appScreenshot", "appPreview"]) {
        const res = await call(
          `/v1/appStoreVersionLocalizations/${l.id}/${kind}Sets?include=${kind}s&limit=50`,
        );
        for (const s of res.data)
          sets[s.attributes.screenshotDisplayType ?? s.attributes.previewType] =
            s.relationships[`${kind}s`].data?.length ?? 0;
      }
      save(`${base}/media.json`, sets);
      save(
        `${base}/placements.json`,
        await call(
          `/v1/appStoreVersionLocalizations/${l.id}/placements?include=image&limit=50`,
        ),
      );
    }
  }

  if (process.env.PLAY_KEY_JSON) {
    const { call } = await playClient();
    save("play/releases.json", await call("/tracks/production/releases"));
    const { id } = await call("/edits", { method: "POST", body: {} });
    try {
      const { listings = [] } = await call(`/edits/${id}/listings`);
      for (const l of listings) {
        save(`play/${l.language}.json`, l);
        const images = {};
        for (const type of [
          "icon",
          "featureGraphic",
          ...Object.values(PLAY_SETS),
        ])
          images[type] =
            (await call(`/edits/${id}/listings/${l.language}/${type}`))
              .images ?? [];
        save(`play/${l.language}-images.json`, images);
      }
      save(
        "play/production.json",
        await call(`/edits/${id}/tracks/production`),
      );
    } finally {
      await call(`/edits/${id}`, { method: "DELETE" });
    }
  }
}

async function main([command, ...rest]) {
  const flag = (name) => {
    const i = rest.indexOf(`--${name}`);
    return i === -1 ? undefined : rest[i + 1];
  };
  if (command === "pull") return pull(flag("out"));
  if (!["check", "build"].includes(command))
    throw new Error("Use check, build or pull");
  const { version, problems } =
    command === "build"
      ? build({ out: flag("out"), media: flag("media") })
      : readTexts();
  for (const p of problems) console.error(`listing: ${p}`);
  if (problems.length) process.exit(1);
  console.log(`The store listing for ${version} is fine`);
}

if (require.main === module)
  main(process.argv.slice(2)).catch((error) => {
    console.error(error.message);
    process.exit(1);
  });

module.exports = { build, readTexts };
