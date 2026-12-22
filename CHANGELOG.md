# Changelog

## 2.2.0

### Added

- New app themes: high contrast, colorblind and the original Termix look, each in dark and light
- The app uses the theme and accent color you picked on the active account's server, your own theme file included. Picking one on the phone still wins, and "Same as" your server goes back

### Changed

- Home screen widgets use the app's theme and accent with the 27.1 colors, lines and card corners, in the phone's font
- New app icon colors: a blue mark on the dark gray of the web app
- The start screen is light on a light phone and dark on a dark one
- Home has Add host and an Edit Home pencil in a row on top, and its cards match the rest of the app
- Notifications, Tools, Find anything, the first run, signing in and the lock screen have the new look. Mark read and delete are in each notification's menu
- Find anything is a small panel like on the web, and lists pages too, your server's plugin pages with them
- Tablets: pin a tool to the sidebar from its menu on the Tools page
- Nothing in the app animates any more: views, toasts, switches, tabs and panels appear and go at once. The system's screen and sheet slides stay
- With Reduce motion on, spinners are plain words and the terminal cursor stops blinking
- New icons: GitHub's Octicons, the same ones the web app uses
- Buttons, fields, switches, lists, cards, menus and sheets look like the web app's, with thin lines, small corners and labels beside the fields on tablets
- The app's text uses the phone's own font. The terminal, code and keys stay in the monospace one
- Messages show at the bottom, one at a time
- Phones: one strip on top of the main tabs with search, notifications and the account. The page titles are gone
- Tablets and an open iPhone Duo: a sidebar with search, your pinned pages and every host, with its open sessions under it. Hiding it leaves the tabs in a narrow column. It replaces the host list beside sessions
- Tablets: a status bar with the host in front, its state and delay, and the connections, tunnels and file transfers that keep running. Tap one to go there or stop it
- Phones: a line above the tabs shows file transfers while they run, and the ones that failed
- The app has the colors of Termix 27.1. The themes you already use keep their names, and your accent color stays
- A new install follows the phone between dark and light
- An accent color is optional now, each theme has its own
- The terminal and plugin pages follow every app theme, with the terminal colors that belong to it
- Works with Termix 27.1, where the file manager, Docker, tunnels, stats, alerts, snippets and the other main features are part of the server instead of plugins. Older servers keep working as before
- Sync and alerts messages say to turn the feature on, not a plugin, since newer servers have no plugin for them
- New tagline in the store description: connect to and manage your servers from web, desktop and phone
- The Plugins page lists the plugins on each linked server as Community or No longer maintained, with their version, state and problems. What is built into Termix is not listed. Plugins are installed, updated and turned on or off in the web app
- Tailscale, Session Sharing, Services and Wake-on-LAN pages now open the plugin's own page from the server
- Pages of the plugins the Termix team no longer maintains open in the app without the plugin asking for it, like Workspaces, Termix Identity and Tmux Monitor
- Actions, Approvals and Run history work on Termix 27.1 with no plugin
- RSA keys can be made on Termix 27.1 with no plugin
- A plugin's page for a host shows only on hosts that have the plugin turned on
- Plugin pages use the 27.1 colors, lines and corners of the app's theme
- New host list: add, quick connect, search and filters on one row on top, one line between hosts, the OS logo of hosts that reported one and a menu button on every row
- New host editor: Save and connect, Save, Test and Delete on top, sections as cards, and errors under their fields after the first try to save. Tablets get a list of sections at the left
- Credentials, host defaults and host sharing use the same rows, cards and forms
- Files: the path and its buttons share one row, and a long press on a file opens the same menu as its button. Select is in that menu
- Files on a tablet: places at the left, and size, date, permissions and owner in columns that sort
- Files: home and the folders you used before are under Places in the menu
- File transfers show in one line under the files and no longer as a message
- Session tabs are rounded pills in one row, and the split view has a thin line to drag
- Snippets and command history open in a list from the bottom, from the session menu or a key, and close once you picked one
- Remote desktop has its keys, keyboard button and settings in one row on top
- The terminal's search bar, reconnect line, key row and login questions look like the rest of the app
- Key rows: rename and remove are in the menu of a row or group
- Docker, tunnels, services, stats, host actions, run history, import and export and two factor sign in have the new look, with each row's actions in its menu
- Snippets: tap one to read it, hold it to edit. On tablets the snippet shows beside the list
- Settings is a list of pages, each with its own screen. Tablets show the list beside the page
- The Appearance settings are now called Look
- Settings, linked servers, proxy and certificate settings, the account switcher, sharing and shortcuts have the new look

### Removed

- WireGuard gateways in Tunnels. Termix 27.1 no longer has them
- The app's own screens for the Tailscale device list and session share links. Tailscale SSH logins stay
- The Wake-on-LAN card on Home. Waking a host from its menu and the Power widget stay
- Services through the server's Service Manager plugin in the app's own Services tab. The tab runs over the phone's SSH, and the plugin has its own page
- The list of what every plugin does in the app

### Fixed

- Home shows no database error to people who are not an admin on the server
- The page for files shared from another app says so when nothing was shared, instead of loading forever
- A missing space in the hint about large text on the terminal settings page
- A tunnel with no end host no longer says undefined in the tunnel list
- A file uploaded from the file manager no longer gets deleted from the server again a moment later
- The Ctrl+Space tmux prefix in the key row stays after the app restarts, thanks to sswensen
- On Android the keyboard no longer covers the lower edge of the buttons in a sheet, like Connect when a login is asked for
- On iPhone and iPad the terminal uses the font you picked in Settings. Caskaydia Cove, the default, showed as JetBrains Mono
- On iPhone and iPad the keyboard is dark in a dark app theme and light in a light one
- On iPhone and iPad local data sits in a folder that phone backups leave out, and its size shows in Settings

## 2.1.0

### Added

- Actions on a host: every action the server's plugins offer for that host, such as restarting a container or service, with a form, a dry run and the result. New plugins show up with no app update
- Approvals and Run history under Tools, when the server has Operations Center
- Cancel a run that is still going or waiting, and undo a finished one, from Run history
- Notifications have their own screen behind a bell on Home, Hosts and Tools, with an unread count, mark read, mark all read and delete
- Push notifications for server alerts. Turn them on per server in Settings, Notifications and pick how bad an alert has to be. Tapping one opens that server's inbox. Needs Alerts 1.4.0 on the server. The F-Droid build checks for new alerts in the background instead
- WireGuard opens in the app
- The Wake-on-LAN Power page opens in the app, so you can wake machines that are not hosts
- AI Assistant and the Login Security pages (sessions and keys, connect check, admin waits) open in the app
- The Android and iOS files on each release carry signed build provenance you can check with `gh attestation verify`
- Plugin pages in the app can show your own sessions and API keys, revoke your keys right after you tap the page, and show waiting approvals and your own second factors
- Privileged Access, Ansible, DNS, Git, Network Devices, Notes, Object Storage, Out-of-band, Storage Health, UPS Manager and Virtual Machines open in the app
- Plugin pages in the app show other plugins' parts again, like Homepage widgets from Docker or Proxmox. Each part runs in its own web view over the page
- A trackpad or mouse works in remote desktops the phone opens itself on iPad: hover, clicks with the right button and scrolling
- Power widget for one machine from the Power tab: it shows the name and status, and a tap wakes it or shuts it down without opening the app (iOS 17 and Android)
- iPhone Duo: the app lays out around the fold, uses the side bar column for tabs and keeps clear of the inner screen's corners
- Home is a dashboard of cards you can reorder and hide: tap the pencil, drag cards, turn them on or off. Pull down to refresh
- Server card on Home with version, update notice, uptime, database health, hosts online and offline, and logins
- Homepage widgets show on Home as native cards: service grids with up and down dots, links, bookmarks, search, clocks, countdowns, calendars, notes, banners, pings, hosts, RSS, weather, custom APIs and pictures. Other widgets open the full Homepage
- Home cards for notifications, recent activity, approvals you can answer in place, snippets to run on hosts, Wake on LAN and tunnels
- Connect from shows for Telnet, VNC and RDP hosts too, not only SSH. On Automatic, Telnet moves to the server when the phone can't reach the host
- Double tap sends Tab in the terminal, a setting under Terminal | Links and keys. Long press still selects text
- Ligatures switch under Terminal | Font, to draw runs like -> and != as separate characters
- The app comes in 41 languages. It follows the device language, or pick one on the first screen or under Settings | Appearance | Language
- Share a server host with people and roles from its menu: pick the level and when it ends, then change or remove access later

### Changed

- Server notifications no longer show as cards above the host list
- Home on tablets lays its cards out in two columns, and pinned and recent hosts show whether they are online
- With App Lock on, the key to this phone's data is locked by your PIN and biometrics, so the data opens only after you unlock
- Wrong PIN tries are counted across restarts of the app
- Plugin pages reach only their own files and actions on the server
- Plugin pages run plugins made for the newest plugin API (2.9)
- CPU and RAM on host rows are drawn the same way as on the web dashboard, with their labels
- Remote desktops zoom out below fit, and two fingers pan a zoomed in desktop
- Remote desktops the phone opens itself scroll faster: only the changed parts are redrawn on iOS and the connection asks for compression, thanks to loidolt
- On an iPad or Android tablet the app says tablet instead of phone
- Settings > Logs shows which way a terminal connected and why its socket closed

### Fixed

- Google Play no longer hides the app from devices without Wi-Fi or a portrait screen, like Chromebooks and XR headsets
- Sign in to proxy now shows the server's client certificate, so it loads behind mTLS instead of failing with ERR_BAD_SSL_CLIENT_AUTH_CERT
- In split screen and pop up windows on foldables, text is no longer cut short and buttons work again
- Hosts and other rows a server no longer has, like after it was restored or reset, now leave the phone too. Sync now checks the whole list, and the app does it on its own every few hours
- Some sign in and sync text showed codes like &apos; instead of an apostrophe
- Change password and Delete server account have space between them in Settings
- The Suggest commands description in Terminal settings is no longer cut off
- Two linked servers with the same name now show their addresses, so you can tell them apart in tabs, lists and the server menu
- Opening files, Docker, Host Metrics, a tunnel or a remote desktop now shows in recent activity, not only the terminal
- The app no longer crashes on iOS when a page with several web views opens, like Homepage with widgets from other plugins
- Server usage statistics in Settings opens its settings instead of saying the plugin is not made for the app. Any server plugin with settings but no page now shows them, server wide ones only to admins
- Text that names this phone or tablet no longer runs the words together, like "on thisphone"
- On Automatic, a host whose saved login is not on the phone now connects through the server instead of failing. The connection log says which login the phone tried
- Homepage no longer goes black a moment after it opens on a phone
- Signing in through the browser with a passkey, security key or other method no longer comes back with "sent no session back" (needs Termix 26.11.3 or newer)
- Going back to the Hosts tab no longer reloads the whole list; it refreshes in the background
- The SSH engine is built with library releases that have security fixes
- A pinned server is never reached without its pin check, also in builds or cases where the pin could not be set
- Removing an account no longer turns off the pins of another account on the same server
- Android sign in pages now check a pinned server's key even when its certificate is otherwise trusted
- App logs hide more kinds of secrets, such as passphrases, API keys and private keys
- Saving a host on this phone no longer turns off its Host Metrics
- Snippet folders can be picked when creating or editing a snippet on iOS, and No folder clears the folder
- Arrow keys work in pagers like less -S in the fallback terminal
- Android remote desktops draw at the right size and follow zoom and pan
- The first tap after a two finger gesture in a remote desktop clicks again
- A new API key now shows its token once after you create it
- Connecting from the phone uses the host's username when it has one, and the linked credential's only when it doesn't, like the server
- Connections lists each tab by the title its tab shows, so tabs on the same host can be told apart

## 2.0.0

Termix Mobile now works with no server. Hosts, logins and snippets stay encrypted on the phone, and the terminal, files, tunnels, Docker, metrics, services and remote desktop connect straight from it. Link one or more Termix servers to sync with them and use their plugins.

### Added

- Use the app with no server: an encrypted local database, backups locked with a passphrase, and SSH, Telnet, RDP and VNC straight from the phone
- Link more than one Termix server, switch between them, and sync hosts, logins, snippets and settings both ways, also offline and in the background
- Pick per host whether it connects from the phone, through the server or automatically
- Home with open sessions, quick connect, recent and pinned hosts, and live cards for metrics, Docker and services
- A Tools tab and a search palette for hosts, snippets, actions and settings
- Hosts: drag to reorder, select many at once, sub-hosts, filters, colors and icons, jump host order, host defaults
- New native terminal: faster, smooth scrolling, text selection, links, mouse support, OSC 52 and OSC 8
- Terminal themes, fonts with ligatures, cursor, bell, scrollback and pinch to zoom, set globally or per host
- Key rows in groups (Main, Nav, Symbols, Ctrl, tmux), long press keys, sticky Shift and custom keys per host
- Find in the terminal, tmux attach and windows, password and sudo fill at prompts, command history search
- Tab menu to rename, move, split, share and view the connection log, plus drag and swipe between tabs
- Sessions keep running in the background on Android, tabs come back after the app is closed, and reconnects keep what you typed
- File manager over SFTP with no server: transfers with pause and resume, share to a host, code editor, previews and a panel beside the terminal
- Docker, host metrics with history, and systemd or OpenRC services with the journal, on the phone or through the server
- Tunnels on the phone: local, remote and dynamic forwards with auto start (#86)
- Run snippets on many hosts, snippet variables, notes, folders and import or export
- Wake-on-LAN, host status, Tailscale devices and Tailscale SSH checks with no server
- OPKSSH, Step CA and Vault sign in through a linked server
- Make Ed25519 and ECDSA keys, check keys and certificates as you type, and convert PuTTY keys
- Import hosts from a Termix file or SSH config, export them, and share a host by QR code
- Open a host from a `termix-mobile://open` link, for ntfy or Home Assistant (#87)
- Sign in with every login the server lists, including SSO, TOTP and passkeys (passkeys need Termix 26.10.6) (#83)
- Face ID or fingerprint for a server's password, and password manager autofill (#91)
- Servers behind a reverse proxy: extra headers, Cloudflare tokens, basic auth, client certificates and proxy sign in pages
- Pin a server's certificate key, and trust prompts for RDP certificates
- Server plugins with no phone version open inside the app, and Settings, Plugins shows what works where
- Rebuilt Settings with search, text size and row density
- App Lock delays, PIN change and hiding the app in the app switcher
- Split view on tablets with draggable dividers, foldable support, a sidebar on wide windows and resizable windows
- Keyboard shortcuts for iPad and Android, hover and right click for mouse and trackpad
- Home screen widgets with no server, a themed Android icon and copyable app logs
- Better screen reader support, large text and reduce motion
- Opt in anonymous usage statistics

### Changed

- The app opens on Home, tap a host to open its terminal and hold it for everything else
- Bottom bar is Home, Hosts, Sessions, Tools and Settings
- Faster with big folders and thousands of hosts, and the app opens without waiting for the server
- Look and theme colors now match Termix on the web and desktop, including the terminal and app icon
- Popups are sheets, and editors open in place with a back button
- The host editor is one page with sections instead of tabs
- Server sign in is kept in secure storage, renewed on its own, and left out of backups
- A failed or dropped connection stays open, says what went wrong and retries with backoff
- The keyboard editor now edits rows and groups, and your 1.x keys move over
- Commands that look like secrets are no longer saved to history
- Needs iOS 16.4 or newer

### Removed

- Keyboard presets and the compact and hint options

### Fixed

- Android no longer trusts any local network certificate in sign in and remote desktop pages
- Sign in, Docker console and remote desktop pages can no longer load other sites
- App logs no longer hold addresses or tokens
- App Lock and Face ID prompts behave when you return to the app (#100)
- Proxy sign ins are kept after a restart and no longer sign you out of Termix (#103)
- Client certificates (mTLS) are sent on every request, socket and relay (#84)
- SSO stays signed in after signing out of a server, and old sign in links can't be reused
- Servers behind Cloudflare Access work after you sign in (#81)
- Saving a sub-host keeps it under its parent
- Terminal settings, environment variables, startup snippets and tmux from Termix 2.9 and newer now apply
- The first letter typed is no longer a capital (#93)
- Copying text no longer freezes the terminal on Android (#101)
- CJK keyboards, voice typing, symbols and hardware keyboards work in the terminal
- The Android icon is no longer cut off
- Large file uploads no longer fail
- Terminals no longer look open but stop responding after the app was away
- Remote desktop reconnects after switching apps (#104)
- RDP keeps its text size on rotation and resolution when the keyboard opens, and asks again after a wrong password
- In the fallback terminal, a tap is a click in programs that use the mouse (tmux, htop), and swipes scroll the pane under your finger

## 1.6.0

The app now follows which Termix plugins are turned on, and RDP asks for credentials when a host has none saved.

### Added

- Hide host actions, editor sections, settings and keyboard tabs for features the server has turned off
- Refresh the server's features on pull to refresh, when the app comes back and when the server reports a feature is off

### Changed

- Renamed Server Stats to Host Metrics, including the home screen widget, to match Termix

### Fixed

- RDP asks for a username and password when the host has none saved instead of failing with a security type error (#1372)
- Background tabs from features the app does not support no longer open as a terminal

## 1.5.1

Improved terminal text selection, added compatibility for Termix plugins, and fixed several bugs.

### Added

- Added compatibility for the Termix plugin update

### Changed

- Improved terminal selection system

### Fixed

- Restore format checks for guacamole assets
- Respect configured RDP resolution
- Send terminal JWT as protocol fixing infinite reconnect
- Fit VNC and keep touch cords in sync
- Host form keeps field it does not edit
- Handle TOTP/browser sign in replies for files/docker

## 1.5.0

Added home screen widgets, expanded the file manager with pinned files and a trash view, added command history and Wake-on-LAN, and fixed many terminal, keyboard, and login bugs.

### Added

- Added home screen widgets for iOS and Android
  - Quick connect, server status, and snippet widgets
  - Pick which hosts a widget shows and which tab it opens
- Added command history to the terminal
- Added Wake-on-LAN with a new MAC address field on hosts
- Added pinned files and folder shortcuts to the file manager
- Added trash view to restore deleted files
- Added file compression from the file manager
- Added file downloads through the share sheet
- Added tunnel editor to the host form
- Added configurable key repeat for the custom keyboard
- Added snippet reordering and snippet folder renaming
- Added change password and delete account to settings
- Added server alerts to the hosts screen

### Changed

- Bundled Nerd Fonts, xterm, and Guacamole locally so they work offline

### Fixed

- Login sessions no longer expire after 24 hours
- Mobile sessions now survive an app restart
- OIDC callbacks now route correctly instead of hitting a 404
- Login fields no longer sit behind the software keyboard
- Terminal bottom row no longer clipped, rows stay in sync with the visible area
- Touch scrolling now works in TUI apps
- Chevron down now hides the keyboard
- Paste action stays available on iOS
- Hardware keyboard keys captured correctly on iOS and routed directly on Android
- Various Android IME fixes (fast input, suggestions disabled, safe composition)
- Input preserved after backspace on iOS
- No more false heartbeat disconnects on iOS
- Keepalive failures are now surfaced instead of failing silently
- Sessions disconnect properly on unmount and no longer overlap polling requests
- Back navigation works from sessions and snippets on Android
- Docker console now connects instead of being refused
- Remote desktop protocol passed correctly, Android touch jitter tolerated
- Host endpoints now resolve behind proxies
- Clearer error when an Android device cannot reach a local IP
- Server stats widgets fit their container properly
- Android input and file manager fields now vertically centered

## 1.4.0

> [!WARNING]
> Requires Termix v2.3.2+
> Complete UI redesign, added remote desktop and Docker support, improved QOL with new host management options, and fixed many bugs.

### Added

- New login system with support for passkeys and improved UX
- Support for Docker and Remote Desktop (RDP, VNC, and Telnet)
- Added support for jump hosts, SOCKS5 proxies, override credential username, and force keyboard-interactive host options
- Added support for all the same host authentication types as Termix (warpgate, none auth, etc.)
- Added quick connect feature
- Added snippet management
- Added filter/sort in host viewer
- Added credential and host management (create, edit, and delete hosts and credentials)
- Added session management (view and connect to synced connections between web, desktop, and mobile)
- Added account management features (2FA, Active Sessions, and API keys)
- Added appearance customization (theme and accent color)
- Added app lock (requires pin/biometrics to open app)
- Added font selection for the terminal

### Changed

- Complete UI rewrite to match new Termix UI theme

### Fixed

- Allowed local network SSL in Android app
- Keep none-auth terminal prompts alive
- Preserve websocket auth context
- Open OIDC in system browser (fixes passkeys)
- Reset terminal input after special keys
- Capture iOS/iPadOS hardware keyboard special keys (tab, f1-12, etc)
- Guard Android user CA trust
- Improved mobile terminal scroll recovery
- Add shift tab hotkey
- Improved iOS terminal scroll speed

## 1.3.2

Updated compatibility to work with Termix v2.0.0

## 1.3.1

Improved background-keepalive by using Termix v1.11.2 SSH session persistence

> [!WARNING]
> Must be using Termix v1.11.2 or greater for background keepalive

## 1.3.0

Improves keyboard, accessibility, emoji, voice input, SSH host key handling, and fixes many crashes, pasting issues, keyboard UI issues, and IME bugs.

### Added

- Added support for VoiceOver

### Changed

- Improved background keepalive
- Improved hardware/Bluetooth keyboard support
- Disabled auto-correct bar
- Emoji support
- Voice dictation support
- Host key fingerprint modal support

### Fixed

- iPadOS keyboard covering the terminal tab bar
- Paste key not working
- App crashing when using none-auth
- Various Android keyboard issues
- New SSH host connections not working until approving SSH fingerprint
- Multi-character IME input not working on Android

## 1.2.0

Added support for file manager, server stats, tunnels, snippets, and new terminal/host customization

### Added

- Added landscape support
- Added file manager
  - View, edit, and copy/move files
- Added SSH tunnels
  - View, start, stop tunnels
- Added snippets to custom keyboard terminal (no command history)
  - With support for folders and executing with one click

### Changed

- Add server stats
  - Only support for CPU, RAM, and HDD widgets
- TOTP support
- “None” password option support
  - Enter password/ssh key at runtime
- Synced terminal customization (theme, font, etc.)
- Improved text selection

### Fixed

- HTTP hosts not loading
- General keyboard issues

## 1.1.0

Added keyboard/terminal customization and improved login system
This version is only compatible with Termix v1.8.0+

### Added

- Added complete keyboard customization
  - Add/remove keys in the keyboard bar or custom keyboard
  - Change key sizes
- Added terminal customization
  - Change zoom
- Support for iPadOS

### Changed

- Migrated login page to a web view to support reverse proxies and OIDC
- Download signed IPA
- Google Play Store support

### Fixed

- Android OS-trusted custom CA support

## 1.0.0

The initial release of the Termix mobile app.

### Added

- SSH Terminal Access - Full-featured SSH terminal with xterm.js integration and multi-session support
- Advanced Keyboard Features - Dual keyboard modes with a custom terminal keyboard optimized for terminal use
- Host Management - Folder-based organization with real-time server status and visual indicators
- Secure Authentication - 2FA/TOTP multi-factor authentication with JWT token-based security
- Mobile-Optimized Interface - Dark theme with responsive layout and gesture-supported design
- Real-time Communication - WebSocket-based instant responsiveness with auto-reconnect
- Server Configuration - Easy setup with auto connection testing and secure storage
