package expo.modules.termixwidgets

import android.content.Context
import org.json.JSONObject

/** A host the quick tile can open. */
data class SystemHost(
  val id: Int,
  val name: String,
  val subtitle: String,
  val url: String
)

/**
 * Every host, for the quick tile's picker. The widget snapshot only has the few
 * a widget draws. Written by `src/widgets/system.ts`, which follows the widget
 * settings, so the list is empty when widgets are off.
 */
object SystemList {
  private const val SUPPORTED_VERSION = 1
  private const val LIST_KEY = "termix.system.list.v1"
  private const val TILE_HOST_KEY = "termix.system.tile.host"

  /** No host chosen yet. */
  const val NO_HOST = -1

  private fun preferences(context: Context) =
    context.applicationContext
      .getSharedPreferences(SnapshotStore.PREFERENCES_NAME, Context.MODE_PRIVATE)

  /** Null is signed out. Host ids restart per server, so the choice goes too. */
  fun write(context: Context, json: String?) {
    val editor = preferences(context).edit()
    if (json == null) {
      editor.remove(LIST_KEY).remove(TILE_HOST_KEY)
    } else {
      editor.putString(LIST_KEY, json)
    }
    editor.apply()
  }

  fun hosts(context: Context): List<SystemHost> =
    parse(runCatching { preferences(context).getString(LIST_KEY, null) }.getOrNull())

  fun parse(json: String?): List<SystemHost> {
    if (json.isNullOrBlank()) return emptyList()
    return runCatching {
      val root = JSONObject(json)
      if (root.optInt("version") != SUPPORTED_VERSION) return emptyList()
      val list = root.optJSONArray("hosts") ?: return emptyList()
      (0 until list.length()).mapNotNull { index ->
        val host = list.optJSONObject(index) ?: return@mapNotNull null
        SystemHost(
          id = host.optInt("id", NO_HOST),
          name = host.optString("name"),
          subtitle = host.optString("subtitle"),
          url = host.optString("url")
        ).takeIf { it.id != NO_HOST && it.url.isNotEmpty() }
      }
    }.getOrDefault(emptyList())
  }

  fun tileHostId(context: Context): Int =
    runCatching { preferences(context).getInt(TILE_HOST_KEY, NO_HOST) }.getOrDefault(NO_HOST)

  fun setTileHostId(context: Context, hostId: Int) {
    preferences(context).edit().putInt(TILE_HOST_KEY, hostId).apply()
  }

  /** The tile's host. Null when none is chosen or it was removed. */
  fun tileHost(hosts: List<SystemHost>, chosen: Int): SystemHost? =
    if (chosen == NO_HOST) null else hosts.firstOrNull { it.id == chosen }
}
