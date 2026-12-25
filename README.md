<div align="center">

<img src="https://termix.site/img/logo.svg" width="120" alt="Termix Logo" />

<h1>Termix Mobile</h1>

<p>The Termix app for iOS and Android, with or without a Termix server</p>

<p>
  <img src="https://img.shields.io/github/stars/Termix-SSH/Mobile?style=flat&label=Stars&color=3574f0&labelColor=1a1a1a" />
  <img src="https://img.shields.io/github/forks/Termix-SSH/Mobile?style=flat&label=Forks&color=3574f0&labelColor=1a1a1a" />
  <img src="https://img.shields.io/github/v/release/Termix-SSH/Mobile?style=flat&label=Release&color=3574f0&labelColor=1a1a1a" />
  <a href="https://discord.gg/jVQGdvHDrf"><img alt="Discord" src="https://img.shields.io/discord/1347374268253470720?color=3574f0&labelColor=1a1a1a" /></a>
  <a href="https://donate.termix.site/"><img alt="Donate" src="https://img.shields.io/badge/Donate-Support%20Termix-3574f0?style=flat&labelColor=1a1a1a" /></a>
</p>

<p>
  <a href="https://donate.termix.site/"><img alt="Donations this month" src="https://img.shields.io/badge/dynamic/json?style=for-the-badge&label=Donations%20this%20month&query=%24.fiatTotal&prefix=%24&url=https%3A%2F%2Ftermix.site%2Fdonation-snapshot.json&color=3574f0&labelColor=1a1a1a" /></a>
</p>

<img src="./.github/readme/home.jpg" width="200" alt="Home" />
<img src="./.github/readme/hosts.jpg" width="200" alt="Hosts" />
<img src="./.github/readme/terminal.jpg" width="200" alt="Terminal" />
<img src="./.github/readme/files.jpg" width="200" alt="File manager" />

<img src="./.github/readme/metrics.jpg" width="200" alt="Host metrics" />
<img src="./.github/readme/docker.jpg" width="200" alt="Docker" />
<img src="./.github/readme/themes.jpg" width="200" alt="Themes" />
<img src="./.github/readme/snippets.jpg" width="200" alt="Snippets" />

<img src="./.github/readme/tablet.jpg" width="816" alt="Split view on a tablet" />

</div>

<br />

## Overview

Termix Mobile is an SSH client for your phone or tablet. It works fine on its own with no server: your hosts, logins and snippets are kept in an encrypted database on the phone and it connects straight from there. You can also link one or more [Termix](https://github.com/Termix-SSH/Termix) servers to sync with them, reach hosts through them and use their plugins. The [mobile docs](https://docs.termix.site/mobile) have the details.

Want to see Termix first? Check out the [demo](https://demo.termix.site/).

<br />

## Install

Get it for [Android](https://docs.termix.site/install/apps/android) or [iOS](https://docs.termix.site/install/apps/ios) (iOS 16.4 or newer). To hook it up to your server, see [linking a server](https://docs.termix.site/mobile/linking).

<br />

## Features

- No server needed. Everything is saved on the phone in an encrypted database, or link one or more Termix servers and sync both ways
- A fast native terminal with tabs, split view, key rows you can change and sessions that keep running
- File manager with an editor, previews and transfers you can pause
- Remote desktop over RDP, VNC and Telnet
- Docker, services, tunnels, snippets and host stats
- Push alerts from your servers, home screen widgets and app lock
- Phones, tablets and foldables, in 41 languages

<details>
<summary>Show every feature</summary>

### Hosts and connections

- Each host can connect from the phone, through the server, or pick on its own
- Folders, drag to reorder, multi select, colors and icons, jump hosts and host defaults
- Quick connect, import and export (Termix files and SSH config), and sharing with people and roles
- Opens ssh, rdp and vnc links from other apps, and adds hosts from a link or QR code
- Wake-on-LAN and online status
- Makes Ed25519 and ECDSA keys, checks keys as you type and converts PuTTY keys
- Tailscale SSH and Warpgate from the phone. OPKSSH, SSH certificates (Vault, OpenBao, step-ca) and secret manager logins through a linked server

### Terminal

- Themes, fonts with optional ligatures and pinch to zoom, for the app or per host
- Key rows in groups (Main, Nav, Symbols, Ctrl, tmux) with custom keys per host
- Find, tmux attach, password and sudo fill, and history search
- Tabs you can rename, drag, swipe and split. They come back after the app closes, and a dropped connection retries without losing what you typed
- Asks before a server uses your forwarded SSH key

### Files and remote desktop

- SFTP from the phone or through your server, and FTP, WebDAV and SMB through a server
- Pause and resume, permissions, a trash, a code editor and previews
- Share files in from other apps, and keep a files panel next to the terminal
- Remote desktop straight from the phone or through your server
- Session recordings from your server, with seek, speed and skip idle

### Managing hosts

- Live stats and history, Docker containers, logs and compose stacks
- systemd and OpenRC services with the journal
- Snippets that run on many hosts at once
- Actions a server offers for a host, with a dry run, approvals and a history you can cancel or undo from
- A Home dashboard with cards you can reorder and hide
- An alert inbox, and push alerts picked per server by how bad they are. Needs Termix 27.1, or the Alerts plugin on older servers

### On your phone or tablet

- Widgets on iOS and Android to open a host, run a snippet, check stats or wake a machine
- A Live Activity, Siri and Shortcuts, a Control Center button and hosts in search on iPhone, and a quick settings tile on Android
- A sidebar, split view and status bar on tablets, foldable support, keyboard shortcuts, mouse and trackpad
- One search for hosts, snippets, actions and settings
- App lock with Face ID, Touch ID or fingerprint, with a PIN as backup
- Dark, light and more themes with your own accent color, or the same look as your server

### Servers and privacy

- Several servers at once, each with its own encrypted copy on the phone, so hosts work offline. Needs sync on in the server (the Sync plugin before Termix 27.1)
- Every login your server has, including SSO, two step codes and passkeys
- Servers behind a reverse proxy, with extra headers, Cloudflare tokens, basic auth, client certificates and proxy sign in pages
- Pages of the plugins on your server. You manage them in the web app
- Backups locked with a passphrase, or wipe it all in Settings
- Anonymous usage stats, off until you say yes on first start. See [what gets sent](https://docs.termix.site/privacy#mobile-app)

</details>

Anyone can fix a translation or add a language, see [translations](src/i18n/locales/README.md).

<br />

## Sponsors

For a paid sponsor spot, email [mail@termix.site](mailto:mail@termix.site).

<!-- SPONSORS:START -->

<div align="center">

<br />

<a href="https://www.blacksmith.sh/">
  <img src="https://termix.site/img/sponsors/blacksmith.svg" height="40" alt="Blacksmith" />
</a>
&nbsp;&nbsp;&nbsp;
<a href="https://www.cloudflare.com/">
  <img src="https://termix.site/img/sponsors/cloudflare.png" height="40" alt="Cloudflare" />
</a>
&nbsp;&nbsp;&nbsp;
<a href="https://akamai.com/">
  <img src="https://termix.site/img/sponsors/akamai.svg" height="40" alt="Akamai" />
</a>
&nbsp;&nbsp;&nbsp;
<a href="https://aws.amazon.com/">
  <img src="https://termix.site/img/sponsors/aws.png" height="40" alt="AWS" />
</a>
&nbsp;&nbsp;&nbsp;
<a href="https://rackgenius.com/">
  <img src="https://termix.site/img/sponsors/rackgenius.png" height="40" alt="Rack Genius" />
</a>
&nbsp;&nbsp;&nbsp;
<a href="https://ginernet.com/">
  <img src="https://termix.site/img/sponsors/ginernet.png" height="40" alt="Ginernet" />
</a>
&nbsp;&nbsp;&nbsp;
<a href="https://www.hetzner.com/?mtm_campaign=termix&mtm_medium=referral&mtm_content=sponsoring_link">
  <img src="https://termix.site/img/sponsors/hetzner.png" height="40" alt="Hetzner" />
</a>
&nbsp;&nbsp;&nbsp;
<a href="https://emberswan.com/">
  <img src="https://termix.site/img/sponsors/emberswan.png" height="40" alt="Ember Swan" />
</a>

</div>

<!-- SPONSORS:END -->

<br />

## Support

Report bugs or feature requests for the app in this repo's [issues](https://github.com/Termix-SSH/Mobile/issues/new/choose). Problems with the Termix server go in the [Termix repo](https://github.com/Termix-SSH/Termix/issues/new/choose). Not sure which one? Just open it in Termix.

Questions? Join the [Discord](https://discord.gg/jVQGdvHDrf) server.

<br />

## License

Apache License 2.0. See [LICENSE](LICENSE).
