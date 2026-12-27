// Points the mobile downloads in core's release notes at a mobile version.
// The table comes from core's scripts/generate-release-body.cjs.
const LINK =
  /\[(APK|IPA) \([^)]*\)\]\(https:\/\/github\.com\/Termix-SSH\/Mobile\/releases\/download\/[^/)]+\/(termix_android\.apk|termix_ios\.ipa)\)/g;

function withMobileVersion(body, version) {
  return body.replace(
    LINK,
    (_, kind, file) =>
      `[${kind} (${version})](https://github.com/Termix-SSH/Mobile/releases/download/v${version}/${file})`,
  );
}

module.exports = { withMobileVersion };
