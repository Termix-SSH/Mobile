package expo.modules.termixwidgets

import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Bridges the JS widget layer to the Android home screen.
 *
 * The app writes one JSON snapshot into shared preferences; the widget
 * providers read it back in the launcher's process. Keeping the transport to a
 * single string keeps the two sides decoupled - the contract lives in
 * `src/widgets/types.ts`.
 */
class TermixWidgetsModule : Module() {
  private val context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("TermixWidgets")

    Constants(
      "isSupported" to true,
      "containerId" to SnapshotStore.PREFERENCES_NAME
    )

    AsyncFunction("setSnapshot") { json: String ->
      SnapshotStore.write(context, json)
      WidgetUpdater.updateAll(context)
    }

    AsyncFunction("clearSnapshot") {
      SnapshotStore.clear(context)
      // Host ids restart per server, so a stale choice must not survive a
      // sign-out into a different account.
      WidgetSelection.clearAll(context)
      WidgetUpdater.updateAll(context)
    }

    AsyncFunction("reloadWidgets") {
      WidgetUpdater.updateAll(context)
    }

    AsyncFunction("setPowerSnapshot") { json: String ->
      PowerStore.writeSnapshot(context, json)
      PowerWidgetProvider.renderAll(context)
    }

    AsyncFunction("setPowerAccess") { accountId: String, json: String? ->
      PowerStore.setAccess(context, accountId, json)
    }

    AsyncFunction("setSystemList") { json: String? ->
      SystemList.write(context, json)
      HostTileService.refresh(context)
    }

    AsyncFunction("clearPower") {
      PowerStore.clear(context)
      PowerWidgetProvider.renderAll(context)
    }
  }
}
