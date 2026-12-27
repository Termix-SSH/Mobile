import AppIntents
import Foundation

/// The shortcuts iOS offers by itself, with what to say to Siri.
struct TermixShortcuts: AppShortcutsProvider {
  static var appShortcuts: [AppShortcut] {
    AppShortcut(
      intent: ConnectHostIntent(),
      phrases: [
        "Connect to \(\.$host) with \(.applicationName)",
        "Open \(\.$host) in \(.applicationName)",
        "Connect to a host with \(.applicationName)",
      ],
      shortTitle: "Connect to a Host",
      systemImageName: "terminal"
    )
    AppShortcut(
      intent: RunSnippetIntent(),
      phrases: [
        "Run \(\.$snippet) with \(.applicationName)",
        "Run a snippet with \(.applicationName)",
      ],
      shortTitle: "Run a Snippet",
      systemImageName: "play"
    )
  }
}

/// The native module calls this by name when the host list changed.
@objc(TermixShortcutsUpdater)
final class TermixShortcutsUpdater: NSObject {
  @objc static func update() {
    TermixShortcuts.updateAppShortcutParameters()
  }
}
