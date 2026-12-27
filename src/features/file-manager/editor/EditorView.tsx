import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { LoadingState, Surface } from "@/ui";
import { Asset } from "expo-asset";
import {
  webFill,
  WebView,
  type WebViewHandle,
  type WebViewMessageEvent,
} from "@/ui/web-view";
import { LOCAL_PAGE_ORIGINS, stayOnLocalPage } from "@/utils/webview";
import { useTheme, useThemeColor } from "@/contexts/ThemeContext";
import { readLocalText } from "@/utils/localFile";
import { languageFor } from "./language";

let editorScript: Promise<string> | null = null;

function loadEditorScript() {
  if (!editorScript) {
    editorScript = (async () => {
      const [asset] = await Asset.loadAsync([
        require("../../../../assets/editor/editor.js.html"),
      ]);
      return readLocalText(asset.localUri ?? asset.uri);
    })();
    editorScript.catch(() => {
      editorScript = null;
    });
  }
  return editorScript;
}

const page = (script: string, background: string) => `<!doctype html>
<html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'">
<style>html,body,#editor{margin:0;width:100%;height:100%;overflow:hidden;overscroll-behavior:none;background:${background}}</style>
</head><body><div id="editor"></div><script>${script.replace(/<\/script/gi, "<\\/script")}</script></body></html>`;

export interface EditorHandle {
  /** The text as it is in the editor now. */
  getText: () => Promise<string>;
  /** `text` is what was saved; anything typed since stays unsaved. */
  markSaved: (text: string) => void;
  openSearch: () => void;
}

/** CodeMirror in a WebView with no network, themed like the app. */
export const EditorView = forwardRef<
  EditorHandle,
  {
    text: string;
    name: string;
    path: string;
    fontSize: number;
    wrap: boolean;
    onDirty: (dirty: boolean) => void;
    onSave: () => void;
  }
>(({ text, name, path, fontSize, wrap, onDirty, onSave }, ref) => {
  const color = useThemeColor();
  const { isDark } = useTheme();
  const web = useRef<WebViewHandle>(null);
  const [script, setScript] = useState<string | null>(null);
  const waiting = useRef<((text: string) => void)[]>([]);
  const ready = useRef(false);

  useEffect(() => {
    let alive = true;
    void loadEditorScript().then((s) => alive && setScript(s));
    return () => {
      alive = false;
    };
  }, []);

  const send = (message: Record<string, unknown>) =>
    web.current?.injectJavaScript(
      `window.termixEditor && window.termixEditor(${JSON.stringify(message)}); true;`,
    );

  useEffect(() => {
    if (ready.current) send({ type: "setFontSize", fontSize });
  }, [fontSize]);

  useEffect(() => {
    if (ready.current) send({ type: "setWrap", wrap });
  }, [wrap]);

  useImperativeHandle(ref, () => ({
    getText: () =>
      new Promise((resolve) => {
        waiting.current.push(resolve);
        send({ type: "getText" });
      }),
    markSaved: (saved) => send({ type: "markSaved", text: saved }),
    openSearch: () => send({ type: "search" }),
  }));

  const onMessage = (event: WebViewMessageEvent) => {
    let message: { type?: string; dirty?: boolean; text?: string };
    try {
      message = JSON.parse(event.nativeEvent.data);
    } catch {
      return;
    }
    if (message.type === "ready") {
      ready.current = true;
      send({
        type: "load",
        text,
        language: languageFor(name, path),
        fontSize,
        wrap,
        theme: {
          background: color("content"),
          foreground: color("fg"),
          muted: color("fg-dim"),
          border: color("line"),
          accent: color("accent"),
          selection: color("hover"),
          gutter: color("content"),
          dark: isDark,
        },
      });
    } else if (message.type === "change") {
      onDirty(!!message.dirty);
    } else if (message.type === "text") {
      const resolve = waiting.current.shift();
      resolve?.(message.text ?? "");
    } else if (message.type === "save") {
      onSave();
    }
  };

  if (!script) {
    return (
      <Surface className="flex-1 items-center justify-center">
        <LoadingState />
      </Surface>
    );
  }

  return (
    <WebView
      ref={web}
      originWhitelist={LOCAL_PAGE_ORIGINS}
      source={{ html: page(script, color("content")) }}
      onMessage={onMessage}
      javaScriptEnabled
      domStorageEnabled={false}
      incognito
      cacheEnabled={false}
      allowFileAccess={false}
      allowsLinkPreview={false}
      setSupportMultipleWindows={false}
      hideKeyboardAccessoryView
      keyboardDisplayRequiresUserAction={false}
      // CodeMirror scrolls itself. The page must not pan or bounce around it.
      scrollEnabled={false}
      bounces={false}
      overScrollMode="never"
      contentInsetAdjustmentBehavior="never"
      automaticallyAdjustContentInsets={false}
      onShouldStartLoadWithRequest={stayOnLocalPage}
      style={webFill(color("content"))}
    />
  );
});
EditorView.displayName = "EditorView";
