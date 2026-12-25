import AppIntents
import SwiftUI
import WidgetKit

/// The host a Control Center button opens.
@available(iOSApplicationExtension 18.0, *)
struct HostControlIntent: ControlConfigurationIntent {
  static var title: LocalizedStringResource = "Host"
  static var description = IntentDescription("Choose which host the button opens.")

  @Parameter(title: "Host")
  var host: TermixHost?

  init() {}
}

/// Button for Control Center, the Lock Screen and the Action button.
@available(iOSApplicationExtension 18.0, *)
struct HostControl: ControlWidget {
  static let kind = "TermixHostControl"

  var body: some ControlWidgetConfiguration {
    AppIntentControlConfiguration(kind: Self.kind, intent: HostControlIntent.self) { configuration in
      ControlWidgetButton(action: OpenHostIntent(host: configuration.host)) {
        Label(configuration.host?.name ?? "Termix", systemImage: "terminal")
      }
    }
    .displayName("Connect to a Host")
    .description("Opens a terminal on the host you choose.")
    .promptsForUserConfiguration()
  }
}
