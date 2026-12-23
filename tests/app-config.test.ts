const config = require("../app.json").expo;

test("Android never backs up app data", () => {
  expect(config.android.allowBackup).toBe(false);
});

test("other apps can open ssh, rdp, vnc and add host links", () => {
  const schemes = (filters: any[]) =>
    filters.flatMap((filter) => filter.data.map((each: any) => each.scheme));
  expect(new Set(schemes(config.android.intentFilters))).toEqual(
    new Set(["termix", "ssh", "rdp", "vnc"]),
  );
  expect(config.ios.scheme).toEqual(["termix", "ssh", "rdp", "vnc"]);
  // Sign in and widgets keep the app's own scheme first.
  expect(config.scheme).toBe("termix-mobile");
});

test("the local database is built with SQLCipher", () => {
  const sqlite = config.plugins.find(
    (p: unknown) => Array.isArray(p) && p[0] === "expo-sqlite",
  );
  expect(sqlite?.[1]).toEqual({ useSQLCipher: true });
});

describe("no backups or device transfer", () => {
  const plugin = require("../plugins/withNoBackup.js");

  test("the plugin is on and secure store leaves backup rules to it", () => {
    expect(config.plugins).toContain("./plugins/withNoBackup.js");
    expect(config.plugins).toContainEqual([
      "expo-secure-store",
      { configureAndroidBackup: false },
    ]);
  });

  test("cloud backup and device transfer both exclude every kind of storage", () => {
    const rules: string = plugin.DATA_EXTRACTION_RULES;
    for (const section of ["cloud-backup", "device-transfer"]) {
      const body = rules.split(`<${section}>`)[1].split(`</${section}>`)[0];
      for (const domain of [
        "root",
        "file",
        "database",
        "sharedpref",
        "external",
      ]) {
        expect(body).toContain(`<exclude domain="${domain}" path="." />`);
      }
    }
    expect(plugin.FULL_BACKUP_CONTENT).toContain(
      '<exclude domain="database" path="." />',
    );
  });

  test("the manifest points at the rules", async () => {
    const out = plugin({ name: "t", slug: "t" });
    const manifest = {
      manifest: {
        application: [{ $: { "android:name": ".MainApplication" } }],
      },
    };
    const result = await out.mods.android.manifest({
      ...out,
      modResults: manifest,
      modRequest: { platform: "android", modName: "manifest" },
    });
    expect(result.modResults.manifest.application[0].$).toMatchObject({
      "android:allowBackup": "false",
      "android:dataExtractionRules": "@xml/termix_data_extraction_rules",
      "android:fullBackupContent": "@xml/termix_backup_rules",
    });
  });
});

describe("web view pins", () => {
  const plugin = require("../plugins/withWebViewPins.js");
  const OLD_ANDROID = [
    "import java.net.InetAddress;",
    "import java.net.URI;",
    "public class RNCWebViewClient {",
    "    private static boolean isTermixLocalNetworkHost(String url) {",
    "        return true;",
    "    }",
    "",
    "    @Override",
    "    public void onReceivedSslError(final WebView webView, final SslErrorHandler handler, final SslError error) {",
    "        String failingUrl = error.getUrl();",
    "",
    "        if (isTermixLocalNetworkHost(failingUrl)) {",
    "            handler.proceed();",
    "            return;",
    "        }",
    "",
    "        // Cancel request after obtaining top-level URL.",
    "        handler.cancel();",
    "    }",
    "",
    "    @Override",
    "    public void onPageFinished(WebView webView, String url) {",
    "        super.onPageFinished(webView, url);",
    "        emitFinishEvent(webView, url);",
    "    }",
    "}",
  ].join("\n");

  test("the old LAN bypass is no longer used", () => {
    expect(config.plugins).toContain("./plugins/withWebViewPins.js");
    expect(config.plugins).not.toContain(
      "./plugins/withAndroidLocalNetworkSsl.js",
    );
  });

  test("Android proceeds only for a pinned key, and the old bypass is gone", () => {
    const out = plugin.patchAndroid(OLD_ANDROID);
    expect(out).not.toContain("isTermixLocalNetworkHost");
    expect(out).toContain('"matchesWebCertificate"');
    expect(out.indexOf("matchesWebCertificate")).toBeLessThan(
      out.indexOf("handler.cancel()"),
    );
    expect(plugin.patchAndroid(out)).toBe(out);
  });

  test("Android checks a pinned host's page key when it shows and when it is done", () => {
    const out = plugin.patchAndroid(OLD_ANDROID);
    expect(out.match(/"webPageAllowed"/g)).toHaveLength(2);
    expect(out).toContain("public void onPageCommitVisible(");
    // The check runs before the page is reported as loaded.
    expect(
      out.indexOf('"webPageAllowed"', out.indexOf("void onPageFinished")),
    ).toBeLessThan(out.indexOf("emitFinishEvent"));
    expect(out).toContain('webView.loadUrl("about:blank")');
    expect(plugin.patchAndroid(out)).toBe(out);
  });

  test("Android web views show the client certificate saved for the host", () => {
    const out = plugin.patchAndroid(OLD_ANDROID);
    expect(out).toContain("public void onReceivedClientCertRequest(");
    expect(out).toContain('"webClientCert"');
    expect(out).toContain("request.proceed(");
    expect(out).toContain(
      "super.onReceivedClientCertRequest(webView, request);",
    );
    expect(out.match(/onReceivedClientCertRequest\(WebView/g)).toHaveLength(1);
    expect(plugin.patchAndroid(out)).toBe(out);
  });

  test("Android refuses to build when the page anchors move", () => {
    const moved = OLD_ANDROID.replace(
      "        super.onPageFinished(webView, url);\n",
      "",
    );
    expect(() => plugin.patchAndroid(moved)).toThrow(/missing anchor/);
  });

  test("iOS answers pinned hosts by key, and refuses a changed key", () => {
    const objc = [
      "{",
      "  if ([[challenge protectionSpace] authenticationMethod] == NSURLAuthenticationMethodClientCertificate) {",
      "  }",
      "}",
    ].join("\n");
    const out = plugin.patchIos(objc);
    expect(out).toContain('NSSelectorFromString(@"pinState:host:")');
    expect(out).toContain(
      "NSURLSessionAuthChallengeCancelAuthenticationChallenge",
    );
    expect(plugin.patchIos(out)).toBe(out);
  });

  test("iOS answers a client certificate challenge with the saved identity", () => {
    const anchor =
      "  if ([[challenge protectionSpace] authenticationMethod] == NSURLAuthenticationMethodClientCertificate) {";
    const objc = [
      "{",
      anchor,
      "    completionHandler(NSURLSessionAuthChallengeUseCredential, clientAuthenticationCredential);",
      "  }",
      "}",
    ].join("\n");
    const out = plugin.patchIos(objc);
    expect(out).toContain('NSSelectorFromString(@"credentialForHost:")');
    // The saved identity is tried inside the branch, before the stock answer.
    expect(out.indexOf("credentialForHost:")).toBeGreaterThan(
      out.indexOf(anchor),
    );
    expect(out.indexOf("credentialForHost:")).toBeLessThan(
      out.indexOf("clientAuthenticationCredential"),
    );
    expect(plugin.patchIos(out)).toBe(out);
  });
});
