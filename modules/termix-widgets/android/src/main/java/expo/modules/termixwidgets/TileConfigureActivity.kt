package expo.modules.termixwidgets

import android.app.Activity
import android.os.Bundle
import android.view.View
import android.widget.ListView
import android.widget.TextView

/**
 * Host picker of the quick tile. Opens on the first tap, and later from a long
 * press on the tile.
 */
class TileConfigureActivity : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    setContentView(R.layout.termix_widget_configure)
    val snapshot = SnapshotStore.read(this)
    val chrome = WidgetTheme.styleConfigure(this, snapshot.theme)
    findViewById<View>(R.id.termix_configure_session).visibility = View.GONE
    findViewById<TextView>(R.id.termix_configure_message)
      .setText(R.string.termix_tile_configure_message)

    val options = SystemList.hosts(this).map { HostOption(it.id, it.name, it.subtitle) }
    val list = findViewById<ListView>(R.id.termix_configure_list)
    if (options.isEmpty()) {
      list.visibility = View.GONE
      findViewById<View>(R.id.termix_configure_empty).visibility = View.VISIBLE
      findViewById<TextView>(R.id.termix_configure_empty_text)
        .setText(R.string.termix_tile_configure_empty)
      findViewById<TextView>(R.id.termix_configure_empty_action).apply {
        setText(R.string.termix_widget_open_action)
        setOnClickListener {
          startActivity(
            WidgetLinks.launchIntent(this@TileConfigureActivity)
              .setData(WidgetSnapshot.FALLBACK_URI)
          )
          finish()
        }
      }
      return
    }

    list.adapter = HostOptionAdapter(
      this,
      options,
      SystemList.tileHostId(this),
      WidgetTheme.parseAccent(this, snapshot.accent),
      chrome
    )
    list.setOnItemClickListener { _, _, position, _ ->
      SystemList.setTileHostId(this, options[position].hostId)
      HostTileService.refresh(this)
      finish()
    }
  }
}
