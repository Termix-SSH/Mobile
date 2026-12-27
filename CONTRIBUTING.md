# Contributing

Termix Mobile is the iOS and Android app for [Termix](https://github.com/Termix-SSH/Termix). Connect to and manage your servers from web, desktop and phone.

## Prerequisites

- [Node.js](https://nodejs.org/en/download/) (built with v24)
- [NPM](https://docs.npmjs.com/downloading-and-installing-node-js-and-npm)
- [Git](https://git-scm.com/downloads)
- For Android: JDK 17 and Android Studio. For iOS: a Mac with Xcode

`package.json` and `package-lock.json` list the libraries. The SSH engine and the terminal engine are native code that
prebuild downloads, pinned by hash. Rust, `cargo-ndk` and the Android NDK are needed only to change the SSH engine in
`modules/termix-ssh`. Release builds are in `.github/workflows/app.yml`.

## Installation

1. Clone the repository:
   ```sh
   git clone https://github.com/Termix-SSH/Mobile
   ```
2. Install the dependencies:
   ```sh
   npm install
   ```

## Running the development server

```sh
npm run start
```

This starts the Expo development server. Open it in a development build, and sign in to a Termix server. If you do not have one, see the [install docs](https://docs.termix.site/install). Expo Go does not work, because the local database needs SQLCipher, which only a development build has.

## Theme and icons

Theme colors in `src/constants/theme.ts` are copied from the [Classic Themes](https://github.com/Termix-SSH/Plugin-Classic-Themes) plugin. Change them there first, then here. `npm test` checks the set is complete.

Every app icon, splash and status bar icon is built from `assets/brand/logo.svg`. After changing the logo or `scripts/icon-spec.cjs`, run:

```sh
npm run icons
npm test
```

## Local database

Each account has its own SQLite file, encrypted with SQLCipher. The tables are in `src/core/db/schema.ts` and mirror the server's sync rows. After changing the schema, run:

```sh
npm run db:generate
npm test
```

This writes a new migration to `drizzle/` and `src/core/db/migrations.ts`. Never edit a migration that has shipped. `npm test` fails when the two disagree.

## Server plugin pages

Server plugins with no phone version run in a web view. The page they run in is built from `scripts/plugin-host/` into `assets/plugin-host/host.js.html`, and every message between the app and the page is typed in `src/core/plugins/frame-protocol.ts`. After changing either, run:

```sh
npm run build:plugin-host
npm test
```

When a foldable screen bends across the page, the app sends `{ t: "fold", fold }`, where `fold` is `{ axis, start, end, active }` in the page's own CSS pixels (`axis` is `"vertical"` when the crease runs top to bottom, `start` and `end` bound the area to keep clear from the page's left or top edge, `active` is true while the screen is bent). It is sent again when the fold moves, bends, goes flat or turns, and with `fold: null` once it no longer crosses the page. Screens that don't fold never get it. The page sets:

- `--termix-fold-start`, `--termix-fold-end` and `--termix-fold-size` on `<html>`, in `px`
- `data-termix-fold="vertical"` or `"horizontal"` on `<html>`, plus `data-termix-fold-active` while bent
- `window.termixFold` to the latest `fold` or `null`, and a `termix:fold` event on `window` with it as `detail`

`start` and `end` are positions in the page's viewport, so they fit a layout that fills the page and does not scroll along the fold. A plugin can lay out two columns around the crease with CSS alone:

```css
html[data-termix-fold="vertical"] .columns {
  display: grid;
  grid-template-columns: var(--termix-fold-start) 1fr;
  column-gap: var(--termix-fold-size);
}
```

## Project layout

- `app/` holds routes only. Each route file imports a screen from `src/`.
- `src/core/` is the shared base: accounts, the API client per server, transports, the feature registry, the local database and repositories, storage and logging.
- `src/features/` holds one folder per feature. Each has a `register.tsx` that adds its tabs, host actions and settings to the registry. Screens read the registry and never check a feature by name.
- `src/screens/`, `src/ui/`, `src/contexts/` hold the app screens, UI parts and providers.
- `tests/` mirrors `src/` and runs with Jest.

## Store screenshots and previews

The Store Media workflow makes the App Store and Google Play screenshots and the App Store previews. It builds the app with `EXPO_PUBLIC_SHOWCASE=1`, which fills This device with sample hosts and fakes every connection, so no server is needed. Android emulators capture each screen on a phone and a tablet, and those same shots are used for both stores. The iOS simulator captures the iPhone Duo shots and, when asked, the preview videos (that build takes about an hour). Each shot is cropped below the status bar and above the home bar, put in a device frame with a caption in the dark theme, and saved as a `store-media` artifact. A release run uploads them (see Releasing).

The tooling lives in `store/`, a separate npm package:

```sh
cd store
npm ci
npm run capture -- --platform ios --device iphone-duo --app path/to/Termix.app   # needs a Mac
npm run capture -- --platform android --device android-phone --app app-release.apk
npm run render                                               # out/raw to out/final
npm run render -- --write-metadata                           # also fills fastlane/metadata/android
```

- What is captured and what is made from it: `store/devices.ts`
- Slide order and text: `store/captions.ts` (words between stars show in the accent color)
- App side: scenarios in `src/showcase/scenarios.ts`, sample data in `src/showcase/seed.ts`

A new scenario needs an entry in `SCENARIOS`, a capture in `CAPTURES` and a slide in `SLIDES`.

## Releasing

The store text is in `store/listing/en-US`, and the update notes for both stores and F-Droid are in `fastlane/metadata/android/en-US/changelogs`. `npm test` checks that they fit. The App Store header and search pictures and the Google Play feature graphic are in `store/art`. Store Media makes them again on every full run.

1. Run Store Media with `media=both` and look at the pictures.
2. Run Build and Push App with `action=submit` and `channel=stable`, and the Store Media run id in `media_run`. It builds the app, fills in both stores, sends both to review and leaves a draft GitHub release with the files. `dry_run` checks everything and sends nothing.
3. Store Release looks at both stores every 30 minutes. An approved version is held.
4. Run Store Release with `action=go-live`. It releases the App Store version. Google Play needs a tap on Publish in Play Console, Publishing overview.
5. Once both stores are live, Store Release publishes the GitHub release and updates the mobile links in the newest core release notes.

To change only the text or pictures of a version that is in review, run Build and Push App with `action=listing`. It builds nothing and sends the version to review again. If a submit failed after the builds were made, give its run id in `build_run` and the same build is used.

`action=pull` in Store Release saves what the stores show now as an artifact.

## Translations

All text in the app comes from `src/i18n/locales/en.json`. Other languages are translated automatically, and anyone can fix a translation or add a new language. See [src/i18n/locales/README.md](src/i18n/locales/README.md).

## Checks

```sh
npm run verify
```

This runs the type check, lint, format check and tests. `npm test` runs only the tests. The same checks run on every
pull request (CI). The SSH engine and native build workflows run when their folders change. A failed check shows the
reason in its log.

Every new feature and every bug fix adds or updates a test.

## End to end tests

The flows in `e2e/flows` use the whole app on a release build, with [Maestro](https://maestro.dev). The `End to end` workflow runs them on an Android emulator and an iOS simulator when app code changes on a dev branch.

To run them on Android you need Docker, Java 17, the Maestro version pinned in `.github/workflows/e2e.yml`, a running emulator and a release APK:

```sh
docker compose -f e2e/world/compose.yaml up -d --build --wait
node e2e/world/seed.mjs
node e2e/run.mjs --platform android --app path/to/app-release.apk
```

Add `--flow files` to run one flow. Screenshots, video and logs of a failure are in `e2e/artifacts`.

To add a flow, write `e2e/flows/<name>.yaml`, then add it to `flows` in `e2e/checks.mjs`, with a check there for anything that must be true on the server. Find things by their text, and add a `testID` only when text is not enough.

By contributing you agree that your work is licensed under Apache 2.0 and that you have the right to give it. How
dependencies and scan findings are handled is in the [dependency policy](https://docs.termix.site/security/dependencies).

## Making a change

1. Fork the [repo](https://github.com/Termix-SSH/Mobile).
2. Create a branch:
   ```sh
   git checkout -b feature/my-new-feature
   ```
3. Make your changes.
4. Commit your changes:
   ```sh
   git commit -m "feat: add my new feature"
   ```
5. Push to your fork:
   ```sh
   git push origin feature/my-new-feature
   ```
6. Open a pull request with a clear description.

## Support

Bugs and feature requests for the mobile app go in [this repo](https://github.com/Termix-SSH/Mobile/issues/new/choose). Add as much detail as you can, in English if possible. You can also ask in the [Discord](https://discord.gg/jVQGdvHDrf) server.
