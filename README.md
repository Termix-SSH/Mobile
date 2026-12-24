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

- No server needed. Everything is saved on the phone in an encrypted database, and you can export a backup locked with a passphrase or wipe it all in Settings
- Link more than one Termix server and switch between them while your tabs keep running. Each server gets its own encrypted copy on the phone that syncs both ways, so its hosts work offline too. Needs sync on in the server (the Sync plugin before Termix 27.1)
- Each host can connect from the phone, through the server, or pick on its own
- A fast native terminal with smooth scrolling, selection, links and mouse support. Themes, fonts (ligatures optional) and pinch to zoom, globally or per host
- Key rows in groups (Main, Nav, Symbols, Ctrl, tmux) with custom keys per host, plus find, tmux attach, password and sudo fill and history search
- Tabs you can rename, drag, swipe and split. Sessions keep running in the background on Android, tabs come back after the app closes, and a dropped connection retries without losing what you typed
- File manager over SFTP from the phone or through your server (FTP, WebDAV and SMB through a server), with pause and resume, sharing files in from other apps, a code editor, previews and a files panel next to the terminal
- Watch session recordings from your server
- Opens ssh, rdp and vnc links from other apps, and adds hosts from a link or QR code
- A Home dashboard with cards you can reorder and hide: open sessions, quick connect, recent and pinned hosts, server health, Homepage widgets, approvals, snippets and tunnels
- Push alerts from your servers, picked per server by how bad they are, and an inbox. Needs Termix 27.1, or the Alerts plugin on older servers
- Run actions a server offers for a host, like restarting a container or service, with a dry run, approvals and a history you can cancel or undo from
- Host metrics with history, Docker containers, logs and compose stacks, systemd and OpenRC services with the journal, tunnels and snippets that run on many hosts at once
- Remote desktop over RDP, VNC and Telnet, straight from the phone or through your server
- Folders, drag to reorder, multi select, colors and icons, jump hosts, host defaults, import and export (Termix files and SSH config), QR sharing, sharing with people and roles, Wake-on-LAN, host status and Tailscale SSH logins
- Make Ed25519 and ECDSA keys, check keys and certificates as you type, and convert PuTTY keys. Warpgate works straight from the phone; OPKSSH, SSH certificates (Vault, OpenBao, step-ca) and secret manager logins work through a linked server
- Every login your server has, including SSO, TOTP and passkeys, and servers behind a reverse proxy (extra headers, Cloudflare tokens, basic auth, client certificates and proxy sign in pages)
- Plugins on your server, listed as Community or No longer maintained. Their pages open inside the app when they support it, and you manage them in the web app
- One search for hosts, snippets, actions and settings
- Sidebar with your hosts and open sessions, split view and a status bar on tablets, foldable support, keyboard shortcuts and mouse or trackpad support
- Home screen widgets on iOS and Android to open a host, run a snippet, check metrics or wake a machine
- A Live Activity, Siri and Shortcuts, a Control Center button and hosts in search on iPhone, and a quick settings tile on Android
- App lock with Face ID, Touch ID or fingerprint, with a PIN as backup
- Dark, light and 13 more themes with your own accent color, or the same look as your server
- 41 languages. Anyone can fix a translation or add a new one, see [translations](src/i18n/locales/README.md)
- Anonymous usage stats, off until you say yes on first start. See [what gets sent](https://docs.termix.site/privacy#mobile-app)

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

Report bugs or ideas for the app in this repo's [issues](https://github.com/Termix-SSH/Mobile/issues/new/choose). Problems with the Termix server go in the [Termix repo](https://github.com/Termix-SSH/Termix/issues/new/choose). Not sure which one? Just open it in Termix.

Questions? Join the [Discord](https://discord.gg/jVQGdvHDrf) server.

<br />

## License

Apache License 2.0. See [LICENSE](LICENSE).
