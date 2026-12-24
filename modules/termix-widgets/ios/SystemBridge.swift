import ActivityKit
import CoreSpotlight
import ExpoModulesCore
import Foundation
import UIKit
import UniformTypeIdentifiers
import WidgetKit

/**
 The app's side of Shortcuts, Control Center and the phone's search.

 The intents live in the app target, where this module can't see them, so the
 two talk through the App Group and notifications. The keys and names are the
 ones of `SystemStore` in `intents/TermixIntents.swift`.
 */
enum SystemBridge {
  static let listKey = "termix.system.list.v1"
  static let requestPrefix = "termix.system.request."
  static let requestNote = Notification.Name("TermixSystemRequest")
  static let resultNote = Notification.Name("TermixSystemResult")

  static func setList(_ json: String?, in defaults: UserDefaults) {
    if let json {
      defaults.set(json, forKey: listKey)
    } else {
      defaults.removeObject(forKey: listKey)
      _ = takeRequests(from: defaults)
    }
    if #available(iOS 18.0, *) {
      ControlCenter.shared.reloadAllControls()
    }
    // Siri learns the host and snippet names from this.
    let update = NSSelectorFromString("update")
    if let updater = NSClassFromString("TermixShortcutsUpdater") as? NSObject.Type,
      updater.responds(to: update)
    {
      updater.perform(update)
    }
  }

  static func addConnect(hostId: Int, to defaults: UserDefaults) {
    let id = UUID().uuidString
    let at = Int(Date().timeIntervalSince1970 * 1000)
    defaults.set(
      "{\"id\":\"\(id)\",\"kind\":\"connect\",\"hostId\":\(hostId),\"at\":\(at)}",
      forKey: requestPrefix + id
    )
    NotificationCenter.default.post(name: requestNote, object: nil)
  }

  /// Every waiting request as a JSON list. Each is handed out once.
  static func takeRequests(from defaults: UserDefaults) -> String {
    let found = defaults.dictionaryRepresentation()
      .filter { $0.key.hasPrefix(requestPrefix) }
    found.keys.forEach { defaults.removeObject(forKey: $0) }
    return "[" + found.values.compactMap { $0 as? String }.joined(separator: ",") + "]"
  }

  static func finish(_ id: String, json: String) {
    NotificationCenter.default.post(
      name: resultNote, object: nil, userInfo: ["id": id, "json": json]
    )
  }
}

/// Hosts in the phone's own search.
enum SpotlightIndex {
  private static let domain = "termix.hosts"

  struct Item: Decodable {
    let id: String
    let title: String
    let detail: String
    let keywords: [String]
  }

  /// Everything old goes first, so a removed host never stays.
  static func replace(with items: [Item]) async throws {
    let index = CSSearchableIndex.default()
    try await index.deleteSearchableItems(withDomainIdentifiers: [domain])
    if items.isEmpty { return }
    try await index.indexSearchableItems(items.map { item in
      let attributes = CSSearchableItemAttributeSet(contentType: .content)
      attributes.title = item.title
      attributes.contentDescription = item.detail
      attributes.keywords = item.keywords
      let entry = CSSearchableItem(
        uniqueIdentifier: item.id, domainIdentifier: domain, attributeSet: attributes
      )
      // The default is one month.
      entry.expirationDate = .distantFuture
      return entry
    })
  }
}

/// A tap on a host in the phone's search.
public class TermixSpotlightSubscriber: ExpoAppDelegateSubscriber {
  public func application(
    _ application: UIApplication,
    continue userActivity: NSUserActivity,
    restorationHandler: @escaping ([UIUserActivityRestoring]?) -> Void
  ) -> Bool {
    guard
      userActivity.activityType == CSSearchableItemActionType,
      let value = userActivity.userInfo?[CSSearchableItemActivityIdentifier] as? String,
      let hostId = Int(value),
      let defaults = try? TermixWidgetsModule.sharedDefaults()
    else {
      return false
    }
    SystemBridge.addConnect(hostId: hostId, to: defaults)
    return true
  }
}

/// Starts, changes and ends the one Live Activity.
enum SessionActivity {
  private static let lock = NSLock()
  private static var last: Task<Void, Never>?

  /// Calls run one after another, in the order they came in.
  @discardableResult
  private static func enqueue(_ work: @escaping () async -> Void) -> Task<Void, Never> {
    lock.lock()
    defer { lock.unlock() }
    let previous = last
    let task = Task.detached {
      await previous?.value
      await work()
    }
    last = task
    return task
  }

  static func show(_ json: String, staleAt: Double, done: @escaping (Bool) -> Void) {
    enqueue {
      done(await apply(json, staleAt: Date(timeIntervalSince1970: staleAt / 1000)))
    }
  }

  static func end(done: @escaping () -> Void) {
    enqueue {
      await endAll()
      done()
    }
  }

  /// The app is about to go, so this waits a moment for it.
  static func endNow() {
    let finished = DispatchSemaphore(value: 0)
    Task.detached {
      await endAll()
      finished.signal()
    }
    _ = finished.wait(timeout: .now() + 1)
  }

  private static func apply(_ json: String, staleAt: Date) async -> Bool {
    guard
      let data = json.data(using: .utf8),
      let state = try? JSONDecoder().decode(
        TermixSessionAttributes.ContentState.self, from: data
      )
    else {
      return false
    }
    let content = ActivityContent(state: state, staleDate: staleAt)
    if let open = current {
      await open.update(content)
      return true
    }
    guard ActivityAuthorizationInfo().areActivitiesEnabled else { return false }
    do {
      _ = try Activity.request(attributes: TermixSessionAttributes(), content: content)
      return true
    } catch {
      return false
    }
  }

  private static var current: Activity<TermixSessionAttributes>? {
    Activity<TermixSessionAttributes>.activities.first {
      $0.activityState == .active || $0.activityState == .stale
    }
  }

  static func now() -> String? {
    guard
      let state = current?.content.state,
      let data = try? JSONEncoder().encode(state)
    else {
      return nil
    }
    return String(data: data, encoding: .utf8)
  }

  private static func endAll() async {
    for activity in Activity<TermixSessionAttributes>.activities {
      await activity.end(nil, dismissalPolicy: .immediate)
    }
  }
}
