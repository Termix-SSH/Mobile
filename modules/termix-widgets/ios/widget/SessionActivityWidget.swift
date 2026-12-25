import ActivityKit
import SwiftUI
import WidgetKit

/// Open sessions and file transfers on the lock screen and Dynamic Island.
struct SessionActivityWidget: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: TermixSessionAttributes.self) { context in
      SessionActivityView(state: context.state, stale: context.isStale)
        .padding(14)
        .activityBackgroundTint(SessionActivityStyle.load().background)
        .activitySystemActionForegroundColor(Theme.fg)
        .widgetURL(context.state.tapURL)
    } dynamicIsland: { context in
      let accent = SessionActivityStyle.load().accent
      return DynamicIsland {
        DynamicIslandExpandedRegion(.bottom) {
          SessionActivityView(state: context.state, stale: context.isStale, onIsland: true)
        }
      } compactLeading: {
        Image(systemName: "terminal")
          .foregroundColor(accent)
      } compactTrailing: {
        SessionActivityBadge(state: context.state, stale: context.isStale)
      } minimal: {
        Image(systemName: "terminal")
          .foregroundColor(accent)
      }
      .widgetURL(context.state.tapURL)
      .keylineTint(accent)
    }
  }
}

/// Colors of the theme the app published for the widgets.
struct SessionActivityStyle {
  let accent: Color
  let background: Color

  static func load() -> SessionActivityStyle {
    let snapshot = SharedStore.loadSnapshot()
    return SessionActivityStyle(
      accent: Theme.accent(snapshot.accent),
      background: Theme.content
    )
  }
}

extension TermixSessionAttributes.ContentState {
  /// A tap beside the rows opens the first one.
  var tapURL: URL? { rows.first.flatMap { URL(string: $0.url) } }
}

/// What fits next to the camera: the percent, or how many are open.
struct SessionActivityBadge: View {
  let state: TermixSessionAttributes.ContentState
  let stale: Bool

  var body: some View {
    if stale {
      Image(systemName: "pause.fill")
        .foregroundColor(Color.white.opacity(0.6))
    } else if let percent = state.transfer?.percent {
      Text("\(Int(percent))%")
        .monospacedDigit()
        .foregroundColor(.white)
    } else {
      Text(state.more.isEmpty ? "\(state.rows.count)" : "\(state.rows.count)\(state.more)")
        .foregroundColor(.white)
    }
  }
}

struct SessionActivityView: View {
  let state: TermixSessionAttributes.ContentState
  let stale: Bool
  var onIsland = false

  // The Dynamic Island is always black.
  private var fg: Color { onIsland ? .white : Theme.fg }
  private var dim: Color { onIsland ? Color.white.opacity(0.65) : Theme.dim }

  var body: some View {
    let accent = SessionActivityStyle.load().accent
    return VStack(alignment: .leading, spacing: 8) {
      HStack(spacing: 6) {
        Text("Termix")
          .font(Theme.text(12, weight: .semibold))
          .foregroundColor(fg)
        Spacer(minLength: 4)
        Text(stale ? state.staleText : state.title)
          .font(Theme.text(12))
          .foregroundColor(dim)
          .lineLimit(1)
      }

      ForEach(state.rows) { row in
        if let url = URL(string: row.url) {
          Link(destination: url) { line(row) }
        } else {
          line(row)
        }
      }

      if !state.more.isEmpty {
        Text(state.more)
          .font(Theme.text(12))
          .foregroundColor(dim)
      }

      if let transfer = state.transfer, !stale {
        VStack(alignment: .leading, spacing: 4) {
          HStack {
            Text(transfer.text)
            Spacer(minLength: 4)
            if let percent = transfer.percent {
              Text("\(Int(percent))%").monospacedDigit()
            }
          }
          .font(Theme.text(12))
          .foregroundColor(dim)
          if let percent = transfer.percent {
            ProgressView(value: min(100, max(0, percent)), total: 100)
              .tint(accent)
          }
        }
      }
    }
    .frame(maxWidth: .infinity, alignment: .leading)
  }

  private func line(_ row: ActivityRow) -> some View {
    HStack(spacing: 8) {
      Circle()
        .fill(stale ? Theme.dim : tone(row.tone))
        .frame(width: 7, height: 7)
      Text(row.name)
        .font(Theme.text(14, weight: .medium))
        .foregroundColor(fg)
        .lineLimit(1)
      Spacer(minLength: 4)
      if !stale {
        if let since = row.since {
          Text(Date(timeIntervalSince1970: since), style: .timer)
            .font(Theme.text(12))
            .monospacedDigit()
            .multilineTextAlignment(.trailing)
            .foregroundColor(dim)
            .frame(maxWidth: 70, alignment: .trailing)
        } else {
          Text(row.state)
            .font(Theme.text(12))
            .foregroundColor(dim)
            .lineLimit(1)
        }
      }
    }
    .accessibilityElement(children: .combine)
    .accessibilityValue(stale ? state.staleText : row.state)
  }

  private func tone(_ tone: String) -> Color {
    switch tone {
    case "ok": return Theme.ok
    case "warn": return Theme.warn
    default: return Theme.dim
    }
  }
}
