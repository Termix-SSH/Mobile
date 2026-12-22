import { WebView as Base } from "react-native-webview";

export type {
  WebViewMessageEvent,
  WebViewNavigation,
} from "react-native-webview";

// The package defaults its props generic to undefined, which types every prop as never.
export const WebView = Base as unknown as typeof Base<object>;
export type WebViewHandle = Base<object>;

/** Fills its parent in a color, so a page never flashes white while it loads. */
export const webFill = (color: string) => ({ flex: 1, backgroundColor: color });
