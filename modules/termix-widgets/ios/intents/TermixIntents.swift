import AppIntents
import Foundation

/**
 The actions Termix offers to Shortcuts, Siri and Control Center.

 Compiled into the app and the widget extension. Every action opens the app and
 leaves a request there: the app has the hosts, the keys and the App Lock, so it
 does the work and this file never connects to anything.
 */
struct SystemList: Decodable {
  static let supportedVersion = 1

  let version: Int
  let hosts: [SystemHost]
  let snippets: [SystemSnippet]
}

struct SystemHost: Decodable {
  let id: Int
  let name: String
  let subtitle: String
  let url: String
}

struct SystemSnippet: Decodable {
  let id: Int
  let name: String
  let folder: String
}

/// Same keys and names as `SystemBridge` in the app's native module.
enum SystemStore {
  static let listKey = "termix.system.list.v1"
  static let requestPrefix = "termix.system.request."
  static let requestNote = Notification.Name("TermixSystemRequest")
  static let resultNote = Notification.Name("TermixSystemResult")

  static var defaults: UserDefaults? {
    guard
      let group = Bundle.main.object(forInfoDictionaryKey: "TermixWidgetsAppGroup") as? String,
      !group.isEmpty
    else {
      return nil
    }
    return UserDefaults(suiteName: group)
  }

  static var list: SystemList {
    guard
      let data = defaults?.string(forKey: listKey)?.data(using: .utf8),
      let list = try? JSONDecoder().decode(SystemList.self, from: data),
      list.version == SystemList.supportedVersion
    else {
      return SystemList(version: SystemList.supportedVersion, hosts: [], snippets: [])
    }
    return list
  }

  /// One key per request, so two at once can't overwrite each other.
  static func send(_ id: String, kind: String, hostId: Int, snippetId: Int? = nil) throws {
    var request: [String: Any] = [
      "id": id,
      "kind": kind,
      "hostId": hostId,
      "at": Int(Date().timeIntervalSince1970 * 1000),
    ]
    if let snippetId { request["snippetId"] = snippetId }
    guard
      let defaults,
      let data = try? JSONSerialization.data(withJSONObject: request),
      let json = String(data: data, encoding: .utf8)
    else {
      throw TermixIntentError.unavailable
    }
    defaults.set(json, forKey: requestPrefix + id)
    NotificationCenter.default.post(name: requestNote, object: nil)
  }
}

enum TermixIntentError: Error, CustomLocalizedStringResourceConvertible {
  case unavailable
  case gone
  case noAnswer
  case failed(String)

  var localizedStringResource: LocalizedStringResource {
    switch self {
    case .unavailable: return "Termix can't take this right now. Open the app and try again."
    case .gone: return "That host no longer exists."
    case .noAnswer: return "Termix did not answer in time."
    case .failed(let message): return "\(message)"
    }
  }
}

// MARK: - Hosts and snippets

struct TermixHost: AppEntity {
  let id: Int
  let name: String
  let subtitle: String

  static var typeDisplayRepresentation: TypeDisplayRepresentation {
    TypeDisplayRepresentation(name: "Host")
  }

  static var defaultQuery = TermixHostQuery()

  var displayRepresentation: DisplayRepresentation {
    subtitle.isEmpty
      ? DisplayRepresentation(title: "\(name)")
      : DisplayRepresentation(title: "\(name)", subtitle: "\(subtitle)")
  }

  init(_ host: SystemHost) {
    id = host.id
    name = host.name
    subtitle = host.subtitle
  }
}

struct TermixHostQuery: EntityStringQuery {
  func entities(for identifiers: [Int]) async throws -> [TermixHost] {
    let hosts = SystemStore.list.hosts
    return identifiers.compactMap { id in
      hosts.first { $0.id == id }.map { TermixHost($0) }
    }
  }

  func entities(matching string: String) async throws -> [TermixHost] {
    let needle = string.trimmingCharacters(in: .whitespacesAndNewlines)
    return SystemStore.list.hosts
      .filter {
        needle.isEmpty
          || $0.name.localizedCaseInsensitiveContains(needle)
          || $0.subtitle.localizedCaseInsensitiveContains(needle)
      }
      .map { TermixHost($0) }
  }

  func suggestedEntities() async throws -> [TermixHost] {
    SystemStore.list.hosts.map { TermixHost($0) }
  }
}

struct TermixSnippet: AppEntity {
  let id: Int
  let name: String
  let folder: String

  static var typeDisplayRepresentation: TypeDisplayRepresentation {
    TypeDisplayRepresentation(name: "Snippet")
  }

  static var defaultQuery = TermixSnippetQuery()

  var displayRepresentation: DisplayRepresentation {
    folder.isEmpty
      ? DisplayRepresentation(title: "\(name)")
      : DisplayRepresentation(title: "\(name)", subtitle: "\(folder)")
  }

  init(_ snippet: SystemSnippet) {
    id = snippet.id
    name = snippet.name
    folder = snippet.folder
  }
}

struct TermixSnippetQuery: EntityStringQuery {
  func entities(for identifiers: [Int]) async throws -> [TermixSnippet] {
    let snippets = SystemStore.list.snippets
    return identifiers.compactMap { id in
      snippets.first { $0.id == id }.map { TermixSnippet($0) }
    }
  }

  func entities(matching string: String) async throws -> [TermixSnippet] {
    let needle = string.trimmingCharacters(in: .whitespacesAndNewlines)
    return SystemStore.list.snippets
      .filter {
        needle.isEmpty
          || $0.name.localizedCaseInsensitiveContains(needle)
          || $0.folder.localizedCaseInsensitiveContains(needle)
      }
      .map { TermixSnippet($0) }
  }

  func suggestedEntities() async throws -> [TermixSnippet] {
    SystemStore.list.snippets.map { TermixSnippet($0) }
  }
}

// MARK: - Actions

struct ConnectHostIntent: AppIntent {
  static var title: LocalizedStringResource = "Connect to a Host"
  static var description = IntentDescription("Opens Termix with a terminal on the host.")
  static var openAppWhenRun = true
  static var authenticationPolicy: IntentAuthenticationPolicy = .requiresAuthentication

  @Parameter(title: "Host")
  var host: TermixHost

  static var parameterSummary: some ParameterSummary {
    Summary("Connect to \(\.$host)")
  }

  func perform() async throws -> some IntentResult {
    try SystemStore.send(UUID().uuidString, kind: "connect", hostId: host.id)
    return .result()
  }
}

struct RunSnippetIntent: AppIntent {
  static var title: LocalizedStringResource = "Run a Snippet"
  static var description = IntentDescription(
    "Opens Termix, runs a saved snippet on a host and gives back what it printed. Termix asks first, unless you allowed the snippet."
  )
  static var openAppWhenRun = true
  static var authenticationPolicy: IntentAuthenticationPolicy = .requiresAuthentication

  @Parameter(title: "Snippet")
  var snippet: TermixSnippet

  @Parameter(title: "Host")
  var host: TermixHost

  static var parameterSummary: some ParameterSummary {
    Summary("Run \(\.$snippet) on \(\.$host)")
  }

  func perform() async throws -> some IntentResult & ReturnsValue<String> {
    let id = UUID().uuidString
    // Listening starts first, so a fast answer is not missed.
    let answer = SystemAnswer(id: id)
    try SystemStore.send(id, kind: "run", hostId: host.id, snippetId: snippet.id)
    return .result(value: try await answer.output())
  }
}

/// What the Control Center button does. Without a host it only opens the app.
struct OpenHostIntent: AppIntent {
  static var title: LocalizedStringResource = "Open Termix"
  static var isDiscoverable = false
  static var openAppWhenRun = true
  static var authenticationPolicy: IntentAuthenticationPolicy = .requiresAuthentication

  @Parameter(title: "Host")
  var host: TermixHost?

  init() {}

  init(host: TermixHost?) {
    self.host = host
  }

  func perform() async throws -> some IntentResult {
    // The button can be older than the host list.
    if let host, SystemStore.list.hosts.contains(where: { $0.id == host.id }) {
      try SystemStore.send(UUID().uuidString, kind: "connect", hostId: host.id)
    }
    return .result()
  }
}

/// Waits for the app to finish one request.
final class SystemAnswer: @unchecked Sendable {
  /// A little over the two minutes the app keeps a request.
  private static let limit: TimeInterval = 130

  private let lock = NSLock()
  private var json: String?
  private var observer: NSObjectProtocol?

  init(id: String) {
    observer = NotificationCenter.default.addObserver(
      forName: SystemStore.resultNote, object: nil, queue: nil
    ) { [weak self] note in
      guard let self, note.userInfo?["id"] as? String == id else { return }
      self.lock.lock()
      self.json = note.userInfo?["json"] as? String
      self.lock.unlock()
    }
  }

  deinit {
    if let observer { NotificationCenter.default.removeObserver(observer) }
  }

  private var current: String? {
    lock.lock()
    defer { lock.unlock() }
    return json
  }

  private struct Answer: Decodable {
    let ok: Bool
    let output: String
    let error: String?
  }

  func output() async throws -> String {
    let end = Date().addingTimeInterval(Self.limit)
    while Date() < end {
      if let data = current?.data(using: .utf8) {
        guard let answer = try? JSONDecoder().decode(Answer.self, from: data) else {
          throw TermixIntentError.unavailable
        }
        if answer.ok { return answer.output }
        throw TermixIntentError.failed(answer.error ?? answer.output)
      }
      try await Task.sleep(nanoseconds: 200_000_000)
    }
    throw TermixIntentError.noAnswer
  }
}
