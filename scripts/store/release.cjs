// Watches a submitted version until it is out in both stores, then publishes
// its draft GitHub release and updates the links in core's release notes.
//   release.cjs status     every 30 minutes in store-release.yml
//   release.cjs go-live    releases on Apple too, once both stores approved
const { appleClient, playClient, request } = require("./api.cjs");
const { withMobileVersion } = require("./core-notes.cjs");

const MOBILE = "Termix-SSH/Mobile";
const CORE = "Termix-SSH/Termix";
const REPORTS = "Termix-SSH/Triage-Bot";
const ASSIGNEE = "LukeGus";
const FILES = ["termix_android.apk", "termix_ios.ipa", "termix_sbom.cdx.json"];

/** The draft waiting for the stores. Betas and SSH engine builds don't count. */
function waitingRelease(releases) {
  return (
    releases.find(
      (r) => r.draft && !r.prerelease && /^v\d+\.\d+\.\d+$/.test(r.tag_name),
    ) ?? null
  );
}

const WORDS = {
  none: "not submitted",
  draft: "not sent for review",
  review: "in review",
  approved: "approved, waiting for you",
  releasing: "going live",
  rejected: "rejected, see the store console",
  live: "live",
};

function report(version, apple, play) {
  const word = (state) => WORDS[state] ?? state;
  const lines = [`App Store: ${word(apple)}`, `Google Play: ${word(play)}`];
  if (apple === "approved" && play === "approved")
    lines.push(
      "",
      "Both stores approved it. Start the go live with the Mobile release prompt.",
    );
  else if (["releasing", "live"].includes(apple) && play === "approved")
    lines.push(
      "",
      "Tap Publish in Play Console: https://play.google.com/console, Publishing overview.",
    );
  else if (apple === "live" && play === "live")
    lines.push("", `Mobile ${version} is out in both stores.`);
  return lines.join("\n");
}

async function run(
  command,
  { apple, play, gh, reports = true, log = console.log },
) {
  const releases = await gh(`/repos/${MOBILE}/releases?per_page=50`);
  const draft = waitingRelease(releases);
  if (!draft) {
    if (command === "go-live") throw new Error("No draft release is waiting.");
    log("No version is waiting for the stores.");
  } else {
    const version = draft.tag_name.slice(1);
    let [appleState, playState] = await Promise.all([
      apple.state(version),
      play.state(version),
    ]);
    if (command === "go-live") {
      const ready = ["approved", "releasing", "live"];
      if (!ready.includes(appleState) || !ready.includes(playState))
        throw new Error(
          `${version} is not approved in both stores. Nothing was released.\n${report(version, appleState, playState)}`,
        );
      if (appleState === "approved") {
        await apple.release(version);
        appleState = "releasing";
      }
    }
    const text = report(version, appleState, playState);
    log(`Mobile ${version}\n${text}`);

    let out = appleState === "live" && playState === "live";
    if (out) {
      const names = draft.assets.map((a) => a.name);
      const missing = FILES.filter((f) => !names.includes(f));
      if (missing.length) {
        out = false;
        log(`::error::The draft is missing ${missing.join(", ")}.`);
      } else {
        await gh(`/repos/${MOBILE}/releases/${draft.id}`, {
          method: "PATCH",
          body: { draft: false, make_latest: "true" },
        });
        log(`Published ${draft.tag_name} on GitHub.`);
      }
    }
    if (reports)
      await tell(gh, version, `${appleState} ${playState}`, text, out);
  }
  await fixCoreNotes(gh, log);
}

/** One private issue per version, with a comment for each change. */
async function tell(gh, version, state, text, done) {
  const title = `Mobile ${version} in the stores`;
  const marker = `<!-- ${state} -->`;
  const open = await gh(`/repos/${REPORTS}/issues?state=open&per_page=100`);
  const issue = open.find((i) => i.title === title);
  const body = `${text}\n\n${marker}`;
  if (!issue) {
    if (done) return;
    await gh(`/repos/${REPORTS}/issues`, {
      method: "POST",
      body: { title, body, assignees: [ASSIGNEE] },
    });
    return;
  }
  if (!issue.body.includes(marker)) {
    await gh(`/repos/${REPORTS}/issues/${issue.number}/comments`, {
      method: "POST",
      body: { body: text },
    });
  }
  if (done || !issue.body.includes(marker))
    await gh(`/repos/${REPORTS}/issues/${issue.number}`, {
      method: "PATCH",
      body: { body, ...(done ? { state: "closed" } : {}) },
    });
}

async function fixCoreNotes(gh, log) {
  const mobile = await gh(`/repos/${MOBILE}/releases/latest`);
  const core = await gh(`/repos/${CORE}/releases/latest`);
  const body = withMobileVersion(core.body, mobile.tag_name.slice(1));
  if (body === core.body) return;
  await gh(`/repos/${CORE}/releases/${core.id}`, {
    method: "PATCH",
    body: { body },
  });
  log(`${core.tag_name} now links mobile ${mobile.tag_name}.`);
}

async function main(command) {
  if (!["status", "go-live"].includes(command))
    throw new Error("Use status or go-live");
  // Triage-Bot is private, so its token is a separate one that can't push here.
  const gh = (path, options) =>
    request(`https://api.github.com${path}`, {
      ...options,
      token: path.startsWith(`/repos/${REPORTS}/`)
        ? process.env.REPORT_TOKEN
        : process.env.GH_TOKEN,
    });
  // Without the Play key the version counts as not submitted there.
  const play = process.env.PLAY_KEY_JSON
    ? await playClient()
    : { state: async () => "none" };
  await run(command, {
    apple: appleClient(),
    play,
    gh,
    reports: Boolean(process.env.REPORT_TOKEN),
  });
}

if (require.main === module)
  main(process.argv[2]).catch((error) => {
    console.error(error.message);
    process.exit(1);
  });

module.exports = { run, waitingRelease };
