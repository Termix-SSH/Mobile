package expo.modules.termixwidgets

import android.app.Activity
import android.content.Context
import android.graphics.Color
import android.text.format.DateUtils
import android.view.View
import android.widget.TextView

/**
 * Color and formatting helpers shared by the providers. The same core tokens as
 * the iOS widget (`ios/widget/WidgetTheme.swift`).
 */
/** What a widget draws with: token colors plus the background and card drawables. */
data class Chrome(
  val content: Int,
  val line: Int,
  val fg: Int,
  val dim: Int,
  val ok: Int,
  val warn: Int,
  val error: Int,
  val background: Int,
  val card: Int
)

object WidgetTheme {
  /**
   * Colors and drawables for the app theme in the snapshot. A theme with no
   * drawable in this build (a newer app) or no theme at all keeps the dark look.
   */
  fun chrome(context: Context, palette: WidgetPalette?): Chrome {
    val default = Chrome(
      content = context.getColor(R.color.termix_widget_content),
      line = context.getColor(R.color.termix_widget_line),
      fg = context.getColor(R.color.termix_widget_fg),
      dim = context.getColor(R.color.termix_widget_dim),
      ok = context.getColor(R.color.termix_widget_ok),
      warn = context.getColor(R.color.termix_widget_warn),
      error = context.getColor(R.color.termix_widget_error),
      background = R.drawable.termix_widget_background,
      card = R.drawable.termix_widget_card
    )
    if (palette == null) return default

    val name = palette.id.replace('-', '_')
    val background = drawableId(context, "termix_widget_background_$name")
    val card = drawableId(context, "termix_widget_card_$name")
    if (background == 0 || card == 0) return default

    return Chrome(
      content = parseHex(palette.content, default.content),
      line = parseHex(palette.line, default.line),
      fg = parseHex(palette.fg, default.fg),
      dim = parseHex(palette.dim, default.dim),
      ok = parseHex(palette.ok, default.ok),
      warn = parseHex(palette.warn, default.warn),
      error = parseHex(palette.error, default.error),
      background = background,
      card = card
    )
  }

  /** Puts the app theme on the pickers shown when a widget is placed. */
  fun styleConfigure(activity: Activity, palette: WidgetPalette?): Chrome {
    val chrome = chrome(activity, palette)
    activity.findViewById<View>(R.id.termix_configure_root).setBackgroundColor(chrome.content)
    fun color(id: Int, value: Int) =
      activity.findViewById<TextView>(id).setTextColor(value)
    color(R.id.termix_configure_title, chrome.fg)
    color(R.id.termix_configure_message, chrome.dim)
    color(R.id.termix_configure_opens, chrome.dim)
    color(R.id.termix_configure_session_terminal, chrome.fg)
    color(R.id.termix_configure_session_stats, chrome.fg)
    color(R.id.termix_configure_session_files, chrome.fg)
    color(R.id.termix_configure_empty_text, chrome.dim)
    return chrome
  }

  private fun drawableId(context: Context, name: String): Int =
    context.resources.getIdentifier(name, "drawable", context.packageName)

  /** Parses `#rrggbb`. */
  fun parseHex(hex: String?, fallback: Int): Int {
    if (hex.isNullOrBlank()) return fallback
    return runCatching { Color.parseColor(hex.trim()) }.getOrDefault(fallback)
  }

  /** Parses the accent, falling back to core's for anything invalid. */
  fun parseAccent(context: Context, hex: String?): Int =
    parseHex(hex, context.getColor(R.color.termix_widget_accent))

  fun statusColor(chrome: Chrome, status: HostStatus): Int = when (status) {
    HostStatus.ONLINE -> chrome.ok
    HostStatus.OFFLINE -> chrome.error
    HostStatus.UNKNOWN -> chrome.dim
  }

  /** Accent below 60%, warn to 85%, error above, as on iOS. */
  fun loadColor(chrome: Chrome, percent: Int, accent: Int): Int = when {
    percent < 60 -> accent
    percent < 85 -> chrome.warn
    else -> chrome.error
  }

  /** Compact freshness label ("now", "4m", "2h", "3d"). */
  fun relativeAge(updatedAt: Long, now: Long = System.currentTimeMillis()): String {
    val elapsed = (now - updatedAt).coerceAtLeast(0)
    return when {
      elapsed < DateUtils.MINUTE_IN_MILLIS -> "now"
      elapsed < DateUtils.HOUR_IN_MILLIS -> "${elapsed / DateUtils.MINUTE_IN_MILLIS}m"
      elapsed < DateUtils.DAY_IN_MILLIS -> "${elapsed / DateUtils.HOUR_IN_MILLIS}h"
      else -> "${elapsed / DateUtils.DAY_IN_MILLIS}d"
    }
  }
}
