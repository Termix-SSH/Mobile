import SwiftUI
import WidgetKit

/**
 Visual language for the widgets.

 Core's tokens and type rules: one line color, the system font, monospace only
 for addresses and commands. Colors travel in the snapshot so a widget follows
 the theme and accent the app draws with.
 */
enum Theme {
  /// The app theme from the last snapshot read. Until one arrives the widgets
  /// use core's dark tokens.
  private static var palette: WidgetPalette?

  static func apply(_ next: WidgetPalette?) {
    palette = next
  }

  private static func tone(_ hex: String?, _ fallback: String) -> Color {
    Color(hex: hex ?? fallback, fallback: Color(hex: fallback))
  }

  static var content: Color { tone(palette?.content, WidgetTokens.content) }
  static var frame: Color { tone(palette?.frame, WidgetTokens.frame) }
  static var line: Color { tone(palette?.line, WidgetTokens.line) }
  static var fg: Color { tone(palette?.fg, WidgetTokens.fg) }
  static var dim: Color { tone(palette?.dim, WidgetTokens.dim) }
  static var ok: Color { tone(palette?.ok, WidgetTokens.ok) }
  static var warn: Color { tone(palette?.warn, WidgetTokens.warn) }
  static var error: Color { tone(palette?.error, WidgetTokens.error) }

  static var radiusCard: CGFloat { CGFloat(palette?.radiusCard ?? WidgetTokens.radiusCard) }

  static func accent(_ hex: String) -> Color {
    tone(hex, WidgetTokens.accent)
  }

  static func statusColor(_ status: HostStatus) -> Color {
    switch status {
    case .online: return ok
    case .offline: return error
    case .unknown: return dim
    }
  }

  /// Load colouring: accent below 60%, warn to 85%, error above.
  static func loadColor(_ percent: Int, accent: Color) -> Color {
    switch percent {
    case ..<60: return accent
    case 60..<85: return warn
    default: return error
    }
  }

  // MARK: - Typography

  static func text(_ size: CGFloat, weight: Font.Weight = .regular) -> Font {
    .system(size: size, weight: weight)
  }

  static func mono(_ size: CGFloat, weight: Font.Weight = .regular) -> Font {
    .system(size: size, weight: weight, design: .monospaced)
  }
}

extension Color {
  /// Parses `#rrggbb` / `#rrggbbaa`, falling back when the string is unusable.
  init(hex: String, fallback: Color = .gray) {
    var cleaned = hex.trimmingCharacters(in: .whitespacesAndNewlines)
    if cleaned.hasPrefix("#") { cleaned.removeFirst() }

    guard cleaned.count == 6 || cleaned.count == 8,
          let value = UInt64(cleaned, radix: 16) else {
      self = fallback
      return
    }

    let hasAlpha = cleaned.count == 8
    let red = Double((value >> (hasAlpha ? 24 : 16)) & 0xFF) / 255
    let green = Double((value >> (hasAlpha ? 16 : 8)) & 0xFF) / 255
    let blue = Double((value >> (hasAlpha ? 8 : 0)) & 0xFF) / 255
    let alpha = hasAlpha ? Double(value & 0xFF) / 255 : 1

    self = Color(.sRGB, red: red, green: green, blue: blue, opacity: alpha)
  }
}

/**
 Applies the widget container background on iOS 17+, a plain background below.

 iOS 17 applies its own content margins inside `containerBackground`, so the
 views add no padding of their own. iOS 16 has neither, so the inset is applied
 here to keep the two paths looking the same.
 */
struct WidgetBackground: ViewModifier {
  let color: Color

  func body(content: Content) -> some View {
    if #available(iOSApplicationExtension 17.0, *) {
      content.containerBackground(color, for: .widget)
    } else {
      content
        .padding(16)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(color)
    }
  }
}

extension View {
  func widgetBackground(_ color: Color = Theme.content) -> some View {
    modifier(WidgetBackground(color: color))
  }

  /// A card: frame color, one line, core's card corners.
  func termixCard() -> some View {
    let shape = RoundedRectangle(cornerRadius: Theme.radiusCard)
    return self
      .background(Theme.frame)
      .clipShape(shape)
      .overlay(shape.strokeBorder(Theme.line, lineWidth: 1))
  }

  /// Strips the tint SwiftUI gives a `Link` label. Without it the shapes inside
  /// a tile (status dot, pin marker, metric bars) are repainted with the link
  /// colour and show up as blank light blocks on the widget.
  func widgetLinkReset() -> some View {
    self
      .buttonStyle(.plain)
      .tint(Theme.fg)
      .foregroundColor(Theme.fg)
  }
}

/// Compact "3m" / "2h" freshness label.
func relativeAge(from date: Date, now: Date = Date()) -> String {
  let seconds = max(0, now.timeIntervalSince(date))
  if seconds < 60 { return "now" }
  if seconds < 3600 { return "\(Int(seconds / 60))m" }
  if seconds < 86_400 { return "\(Int(seconds / 3600))h" }
  return "\(Int(seconds / 86_400))d"
}

/**
 Marks the widget's background as essential.

 iOS 17 offers to strip a widget's background on the Home Screen and renders the
 result in its accented/vibrant modes, which flatten the view tree into solid
 tint-coloured shapes - the opaque bars over unreadable text. These widgets
 carry their own theme and are illegible without their background, so they
 declare it non-removable and stay in full colour.

 There is no modifier that forces a rendering mode: `widgetRenderingMode` is
 read-only environment state the system sets. Declaring the background essential
 is the supported way to opt out.

 A `WidgetConfiguration` modifier, so the availability split is resolved by the
 caller the same way `TermixWidgetBundle` picks a bundle.
 */
extension WidgetConfiguration {
  @available(iOSApplicationExtension 17.0, *)
  func termixEssentialBackground() -> some WidgetConfiguration {
    containerBackgroundRemovable(false)
  }
}
