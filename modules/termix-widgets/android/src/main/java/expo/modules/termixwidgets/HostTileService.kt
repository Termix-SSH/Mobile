package expo.modules.termixwidgets

import android.annotation.SuppressLint
import android.app.PendingIntent
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService

/**
 * Quick Settings tile that opens a terminal on one chosen host. It only opens
 * the app, which asks for App Lock before it connects.
 */
class HostTileService : TileService() {
  override fun onStartListening() {
    super.onStartListening()
    val tile = qsTile ?: return
    val host = chosenHost()
    tile.label = host?.name ?: getString(R.string.termix_tile_label)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      tile.subtitle = if (host == null) getString(R.string.termix_tile_choose) else null
    }
    // Never lit: it is a button, not a switch.
    tile.state = Tile.STATE_INACTIVE
    tile.updateTile()
  }

  override fun onClick() {
    super.onClick()
    if (isLocked) unlockAndRun { open() } else open()
  }

  private fun chosenHost() =
    SystemList.tileHost(SystemList.hosts(this), SystemList.tileHostId(this))

  private fun open() {
    val host = chosenHost()
    val intent = if (host == null) {
      Intent(this, TileConfigureActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    } else {
      WidgetLinks.launchIntent(this).setData(Uri.parse(host.url))
    }
    collapseInto(intent)
  }

  @SuppressLint("StartActivityAndCollapseDeprecated")
  private fun collapseInto(intent: Intent) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      startActivityAndCollapse(
        PendingIntent.getActivity(
          this,
          REQUEST_CODE,
          intent,
          PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
      )
    } else {
      @Suppress("DEPRECATION")
      startActivityAndCollapse(intent)
    }
  }

  companion object {
    private const val REQUEST_CODE = 200_000

    /** Redraws the tile after its host or the host list changed. */
    fun refresh(context: Context) {
      runCatching {
        requestListeningState(context, ComponentName(context, HostTileService::class.java))
      }
    }
  }
}
