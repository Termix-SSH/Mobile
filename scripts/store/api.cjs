// App Store Connect and Google Play calls the release scripts need. Building
// the listing and uploading is fastlane's job (app.yml).
const crypto = require("node:crypto");

const APPLE_APP = "6752672071";
const PACKAGE = "com.karmaa.termix";
const APPLE = "https://api.appstoreconnect.apple.com";
const PLAY = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${PACKAGE}`;

const b64 = (value) =>
  Buffer.from(
    typeof value === "string" ? value : JSON.stringify(value),
  ).toString("base64url");

function jwt(header, claims, key, options = {}) {
  const body = `${b64(header)}.${b64(claims)}`;
  const signature = crypto.sign("sha256", Buffer.from(body), {
    key,
    ...options,
  });
  return `${body}.${signature.toString("base64url")}`;
}

async function request(url, { method = "GET", token, body } = {}) {
  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(60_000),
  });
  const text = await res.text();
  if (!res.ok) {
    const where = new URL(url);
    throw new Error(
      `${method} ${where.host}${where.pathname}: ${res.status} ${text.slice(0, 600)}`,
    );
  }
  return text ? JSON.parse(text) : null;
}

/** One word for both stores. */
const APPLE_STATES = {
  PREPARE_FOR_SUBMISSION: "draft",
  READY_FOR_REVIEW: "draft",
  DEVELOPER_REJECTED: "draft",
  WAITING_FOR_EXPORT_COMPLIANCE: "review",
  WAITING_FOR_REVIEW: "review",
  IN_REVIEW: "review",
  ACCEPTED: "approved",
  PENDING_DEVELOPER_RELEASE: "approved",
  PENDING_APPLE_RELEASE: "releasing",
  PROCESSING_FOR_DISTRIBUTION: "releasing",
  READY_FOR_DISTRIBUTION: "live",
  REPLACED_WITH_NEW_VERSION: "live",
  REJECTED: "rejected",
  METADATA_REJECTED: "rejected",
  INVALID_BINARY: "rejected",
};

const PLAY_STATES = {
  DRAFT: "draft",
  NOT_SENT_FOR_REVIEW: "draft",
  QUEUED: "review",
  IN_REVIEW: "review",
  APPROVED_NOT_PUBLISHED: "approved",
  NOT_APPROVED: "rejected",
  PUBLISHED: "live",
};

function appleClient(env = process.env) {
  const now = Math.floor(Date.now() / 1000);
  const token = jwt(
    { alg: "ES256", kid: env.ASC_KEY_ID.trim(), typ: "JWT" },
    {
      iss: env.ASC_ISSUER_ID.trim(),
      iat: now,
      exp: now + 900,
      aud: "appstoreconnect-v1",
    },
    env.ASC_KEY,
    { dsaEncoding: "ieee-p1363" },
  );
  const call = (path, options) =>
    request(`${APPLE}${path}`, { ...options, token });

  const version = async (name) => {
    const { data } = await call(
      `/v1/apps/${APPLE_APP}/appStoreVersions?filter[platform]=IOS&filter[versionString]=${name}&limit=1`,
    );
    return data[0] ?? null;
  };

  return {
    call,
    version,
    async state(name) {
      const found = await version(name);
      if (!found) return "none";
      const raw = found.attributes.appVersionState;
      return APPLE_STATES[raw] ?? `unknown (${raw})`;
    },
    async release(name) {
      const found = await version(name);
      await call("/v1/appStoreVersionReleaseRequests", {
        method: "POST",
        body: {
          data: {
            type: "appStoreVersionReleaseRequests",
            relationships: {
              appStoreVersion: {
                data: { type: "appStoreVersions", id: found.id },
              },
            },
          },
        },
      });
    },
  };
}

async function playClient(env = process.env) {
  const key = JSON.parse(env.PLAY_KEY_JSON);
  const now = Math.floor(Date.now() / 1000);
  const assertion = jwt(
    { alg: "RS256", typ: "JWT" },
    {
      iss: key.client_email,
      scope: "https://www.googleapis.com/auth/androidpublisher",
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 900,
    },
    key.private_key,
  );
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) throw new Error(`Google sign in failed: ${res.status}`);
  const { access_token: token } = await res.json();
  const call = (path, options) =>
    request(`${PLAY}${path}`, { ...options, token });

  return {
    call,
    async state(name) {
      const { releases = [] } =
        (await call("/tracks/production/releases")) ?? {};
      const found = releases.find((r) => r.releaseName === name);
      if (!found) return "none";
      const raw = String(found.releaseLifecycleState).replace(
        "RELEASE_LIFECYCLE_STATE_",
        "",
      );
      return PLAY_STATES[raw] ?? `unknown (${raw})`;
    },
  };
}

module.exports = {
  APPLE_APP,
  APPLE_STATES,
  PLAY_STATES,
  appleClient,
  jwt,
  playClient,
  request,
};
