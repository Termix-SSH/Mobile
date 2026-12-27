package expo.modules.termixwidgets

import android.app.Activity
import android.appwidget.AppWidgetManager
import android.content.Intent
import android.os.Bundle
import android.view.View
import android.widget.ListView
import android.widget.RadioGroup

/**
 * Host picker shown when a Quick Connect or Server Status widget is placed.
 *
 * Reads the hosts out of the snapshot the app already published, so it needs no
 * network access and works while the app is closed. Picking "Automatic" stores
 * nothing, which keeps the default ordering (pinned, then online, then by name).
 *
 * The result must be RESULT_OK with the widget id, or the launcher cancels the
 * placement, so the activity defaults to a cancelled result and only upgrades it
 * once a choice is committed.
 */
class WidgetConfigureActivity : Activity() {
  private var appWidgetId = AppWidgetManager.INVALID_APPWIDGET_ID
  /** Tab the tiles open. Seeded from the widget's current setting. */
  private var session: SessionKind = SessionKind.TERMINAL

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)

    appWidgetId = intent?.extras?.getInt(
      AppWidgetManager.EXTRA_APPWIDGET_ID,
      AppWidgetManager.INVALID_APPWIDGET_ID
    ) ?: AppWidgetManager.INVALID_APPWIDGET_ID

    // Backing out must leave the widget unplaced rather than half-configured.
    setResult(RESULT_CANCELED, resultIntent())

    if (appWidgetId == AppWidgetManager.INVALID_APPWIDGET_ID) {
      finish()
      return
    }

    setContentView(R.layout.termix_widget_configure)
    val chrome = WidgetTheme.styleConfigure(this, SnapshotStore.read(this).theme)

    val snapshot = SnapshotStore.read(this)
    val hosts = snapshot.hosts
    val list = findViewById<ListView>(R.id.termix_configure_list)
    val empty = findViewById<View>(R.id.termix_configure_empty)

    // The status widget is about metrics, so it opens the stats tab unless the
    // user says otherwise. Quick Connect opens a terminal.
    val defaultSession =
      if (isStatusWidget()) SessionKind.STATS else SessionKind.TERMINAL
    session = WidgetSelection.sessionKind(this, appWidgetId, defaultSession)
    bindSessionPicker()

    if (hosts.isEmpty()) {
      findViewById<View>(R.id.termix_configure_session).visibility = View.GONE
      // No snapshot yet, which is normal when the widget is added before
      // signing in. Committing "Automatic" still places a usable widget, and it
      // fills in as soon as the app publishes.
      list.visibility = View.GONE
      empty.visibility = View.VISIBLE
      findViewById<View>(R.id.termix_configure_empty_action).setOnClickListener {
        commit(WidgetSelection.NO_HOST)
      }
      return
    }

    // Reconfiguring an existing widget should show what it is set to now.
    val current = WidgetSelection.hostId(this, appWidgetId)
    val automatic = HostOption(
      hostId = WidgetSelection.NO_HOST,
      name = getString(R.string.termix_widget_configure_automatic),
      subtitle = getString(R.string.termix_widget_configure_automatic_detail)
    )
    val options = listOf(automatic) + hosts.map {
      HostOption(it.id, it.name, it.subtitle.ifEmpty { it.folder })
    }
    list.adapter = HostOptionAdapter(
      this,
      options,
      current,
      WidgetTheme.parseAccent(this, snapshot.accent),
      chrome
    )
    list.setOnItemClickListener { _, _, position, _ ->
      commit(options[position].hostId)
    }
  }

  /**
   * Which provider this widget belongs to. The launcher hands the configuration
   * activity only a widget id, so the provider is looked up from it.
   */
  private fun isStatusWidget(): Boolean = runCatching {
    AppWidgetManager.getInstance(this)
      ?.getAppWidgetInfo(appWidgetId)
      ?.provider
      ?.className
      ?.contains("Status") == true
  }.getOrDefault(false)

  private fun bindSessionPicker() {
    val group = findViewById<RadioGroup>(R.id.termix_configure_session_group)
    group.check(
      when (session) {
        SessionKind.TERMINAL -> R.id.termix_configure_session_terminal
        SessionKind.STATS -> R.id.termix_configure_session_stats
        SessionKind.FILES -> R.id.termix_configure_session_files
      }
    )
    group.setOnCheckedChangeListener { _, checkedId ->
      session = when (checkedId) {
        R.id.termix_configure_session_stats -> SessionKind.STATS
        R.id.termix_configure_session_files -> SessionKind.FILES
        else -> SessionKind.TERMINAL
      }
    }
  }

  /** Stores the choice, redraws the widget, and lets the launcher place it. */
  private fun commit(hostId: Int) {
    WidgetSelection.setHostId(this, appWidgetId, hostId)
    WidgetSelection.setSessionKind(this, appWidgetId, session)
    runCatching { WidgetUpdater.updateAll(this) }
    setResult(RESULT_OK, resultIntent())
    finish()
  }

  private fun resultIntent(): Intent =
    Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId)
}
