import ActivityKit
import Foundation

/**
 What the Live Activity shows. Compiled into both the app and the widget
 extension: iOS matches the two by the type's name.

 The app sends finished, translated text (`src/core/sessions/live-activity.ts`),
 so the views only lay it out.
 */
struct TermixSessionAttributes: ActivityAttributes {
  struct ContentState: Codable, Hashable {
    let title: String
    let rows: [ActivityRow]
    let more: String
    let transfer: ActivityTransfer?
    let staleText: String
  }
}

struct ActivityRow: Codable, Hashable, Identifiable {
  let id: String
  let name: String
  let state: String
  let tone: String
  /// Epoch seconds it connected.
  let since: Double?
  let url: String
}

struct ActivityTransfer: Codable, Hashable {
  let text: String
  let percent: Double?
}
