/**
 * Home-screen widget integration.
 *
 * - `types` holds the payload contract shared with the native decoders.
 * - `snapshot` turns app state into that payload (pure).
 * - `publish` writes it to the native widget hosts.
 * - `preferences` persists what the user allows widgets to show.
 * - `useWidgetDeepLink` turns widget taps back into in-app navigation.
 */

export * from "./types";
export { buildWidgetSnapshot, buildSignedOutSnapshot } from "./snapshot";
export {
  publishHostSnapshot,
  publishSnippetSnapshot,
  publishSignedOutSnapshot,
  publishWidgetsOff,
  republishWithPreferences,
  resetWidgets,
} from "./publish";
export { loadWidgetPreferences, saveWidgetPreferences } from "./preferences";
export { useWidgetSync, usePowerWidgetSync } from "./useWidgetSync";
export { publishPowerWidget } from "./power";

export { SystemRequests } from "./SystemRequests";
export { useSystemFeatures } from "./useSystemFeatures";
export { WidgetDeepLinkHost } from "./WidgetDeepLinkHost";

export { isWidgetSupported } from "@/modules/termix-widgets";
