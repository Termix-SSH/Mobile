import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { View, type LayoutChangeEvent } from "react-native";
import { useReduceMotion } from "@/ui/motion";
import { Button, FloatBox, IconButton } from "@/ui";
import { WebView, webFill, type WebViewHandle } from "@/ui/web-view";
import { LOCAL_PAGE_ORIGINS, stayOnLocalPage } from "@/utils/webview";
import { ChevronDownIcon } from "@/ui/icons";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { showToast } from "@/utils/toast";
import { useThemeColor } from "@/contexts/ThemeContext";
import type { TerminalConfig } from "@/types";
import type { TerminalThemeColors } from "@/constants/terminal-themes";
import { buildXtermPage, type XtermAssets } from "./page/build";
import { loadXtermAssets } from "../loadXtermAssets";
import { t as tr } from "@/i18n";

export interface XtermTerminalApi {
  sendKeySequence(data: string): void;
  write(text: string): void;
  notifyConnected(fromBackground: boolean, isReattach: boolean): void;
  fit(): void;
  scrollToBottom(): void;
  isSelecting(): boolean;
}

interface Props {
  config: Partial<TerminalConfig>;
  colors: TerminalThemeColors;
  fontFamily: string;
  fontSize: number;
  /** Hidden until the shell sends its first output. */
  hasData: boolean;
  /** The page is up, with its first size. */
  onReady: (cols: number, rows: number) => void;
  onResize: (cols: number, rows: number) => void;
  /** Wheel input xterm makes from touch scrolling. */
  onInput: (data: string) => void;
  onFailure: (message: string) => void;
}

/** The terminal before 2.0, xterm in a web view. Behind the fallback flag only. */
export const XtermTerminalView = forwardRef<XtermTerminalApi, Props>(
  function XtermTerminalView(
    {
      config: terminalConfig,
      colors: themeColors,
      fontFamily: family,
      fontSize,
      hasData,
      onReady,
      onResize,
      onInput,
      onFailure,
    },
    ref,
  ) {
    const accent = useThemeColor()("accent");
    const webViewRef = useRef<WebViewHandle>(null);
    const [htmlContent, setHtmlContent] = useState("");
    const [isSelecting, setIsSelecting] = useState(false);
    const [selectedText, setSelectedText] = useState("");
    const [showScrollToBottomButton, setShowScrollToBottomButton] =
      useState(false);
    const viewportHeightRef = useRef<number | null>(null);
    const viewportDebounceTimerRef = useRef<ReturnType<
      typeof setTimeout
    > | null>(null);
    const pendingDataRef = useRef<string[]>([]);
    const dataFlushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
      null,
    );

    const generateHTML = useCallback(
      (assets: XtermAssets) =>
        buildXtermPage({
          assets,
          config: terminalConfig,
          colors: themeColors,
          fontFamily: family,
          fontSize,
          accent,
        }),
      [terminalConfig, themeColors, family, fontSize, accent],
    );

    // Reduce motion can change under an open terminal.
    const still = useReduceMotion();
    useEffect(() => {
      const blink = !!terminalConfig.cursorBlink && !still;
      webViewRef.current?.injectJavaScript(
        `if (typeof terminal !== 'undefined') terminal.options.cursorBlink = ${blink}; true;`,
      );
    }, [still, terminalConfig.cursorBlink]);

    useEffect(() => {
      loadXtermAssets(family === "CaskaydiaCove NFM").then((assets) => {
        setHtmlContent(generateHTML(assets));
      });
      // Settings apply on the next connection, like before.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(
      () => () => {
        if (dataFlushTimerRef.current) clearTimeout(dataFlushTimerRef.current);
        if (viewportDebounceTimerRef.current)
          clearTimeout(viewportDebounceTimerRef.current);
      },
      [],
    );

    const inject = (js: string) => {
      try {
        webViewRef.current?.injectJavaScript(`${js}; true;`);
      } catch {}
    };

    useImperativeHandle(
      ref,
      () => ({
        sendKeySequence: (data) =>
          inject(`window.sendTerminalKeySequence(${JSON.stringify(data)})`),
        write: (data) => {
          pendingDataRef.current.push(data);
          if (!dataFlushTimerRef.current) {
            dataFlushTimerRef.current = setTimeout(() => {
              dataFlushTimerRef.current = null;
              const batch = pendingDataRef.current.join("");
              pendingDataRef.current = [];
              inject(`window.writeToTerminal(${JSON.stringify(batch)})`);
            }, 16);
          }
        },
        notifyConnected: (fromBackground, isReattach) =>
          inject(`window.notifyConnected(${fromBackground}, ${isReattach})`),
        fit: () => inject("window.nativeFit && window.nativeFit()"),
        scrollToBottom: () => {
          setShowScrollToBottomButton(false);
          inject("window.resetScroll && window.resetScroll()");
        },
        isSelecting: () => isSelecting,
      }),
      [isSelecting],
    );

    const handleLayout = useCallback((event: LayoutChangeEvent) => {
      const h = Math.round(event.nativeEvent.layout.height || 0);
      if (h <= 0 || h === viewportHeightRef.current) return;
      viewportHeightRef.current = h;
      // Debounce so mid-animation frames don't each trigger a pty resize.
      if (viewportDebounceTimerRef.current)
        clearTimeout(viewportDebounceTimerRef.current);
      viewportDebounceTimerRef.current = setTimeout(() => {
        viewportDebounceTimerRef.current = null;
        inject(
          `window.setTerminalViewportHeight && window.setTerminalViewportHeight(${h})`,
        );
      }, 80);
    }, []);

    const clearSelection = () =>
      inject(
        "window.clearTerminalSelection && window.clearTerminalSelection()",
      );
    const selectAll = () =>
      inject("window.selectAllTerminal && window.selectAllTerminal()");
    const copySelection = async () => {
      if (!selectedText) return;
      try {
        await Clipboard.setStringAsync(selectedText);
        showToast.success(tr("terminal.terminalView.copied"));
      } catch {
        showToast.error(tr("terminal.xterm.xtermTerminalView.couldNotCopy"));
      }
      clearSelection();
    };

    const handleMessage = (event: any) => {
      try {
        const message = JSON.parse(event.nativeEvent.data);
        switch (message.type) {
          case "terminalReady":
            if (viewportHeightRef.current) {
              inject(
                `window.setTerminalViewportHeight && window.setTerminalViewportHeight(${viewportHeightRef.current})`,
              );
            }
            onReady(message.data.cols, message.data.rows);
            break;
          case "resize":
            onResize(message.data.cols, message.data.rows);
            break;
          case "selectionStart":
            setIsSelecting(true);
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(
              () => {},
            );
            break;
          case "selectionChanged":
            setSelectedText(message.data?.text || "");
            break;
          case "selectionEnd":
            setIsSelecting(false);
            setSelectedText("");
            break;
          case "scrollState":
            setShowScrollToBottomButton(!message.data.isAtBottom);
            break;
          case "input":
            onInput(message.data);
            break;
        }
      } catch {}
    };

    return (
      <View style={{ flex: 1 }} onLayout={handleLayout}>
        <WebView
          ref={webViewRef}
          source={{ html: htmlContent }}
          originWhitelist={LOCAL_PAGE_ORIGINS}
          onShouldStartLoadWithRequest={stayOnLocalPage}
          style={{
            ...webFill(themeColors.background),
            width: "100%",
            height: "100%",
            opacity: hasData ? 1 : 0,
          }}
          javaScriptEnabled={true}
          domStorageEnabled={true}
          startInLoadingState={false}
          scalesPageToFit={false}
          allowsInlineMediaPlayback={true}
          mediaPlaybackRequiresUserAction={false}
          keyboardDisplayRequiresUserAction={false}
          hideKeyboardAccessoryView={true}
          cacheEnabled={false}
          cacheMode="LOAD_NO_CACHE"
          androidLayerType="hardware"
          onMessage={handleMessage}
          onError={(e) =>
            onFailure(
              tr("terminal.xterm.xtermTerminalView.webviewError", {
                description: e.nativeEvent.description,
              }),
            )
          }
          onHttpError={(e) =>
            onFailure(
              tr("terminal.xterm.xtermTerminalView.webviewHttpError", {
                statusCode: e.nativeEvent.statusCode,
              }),
            )
          }
          scrollEnabled={false}
          overScrollMode="never"
          bounces={false}
          showsHorizontalScrollIndicator={false}
          showsVerticalScrollIndicator={false}
          nestedScrollEnabled={false}
          textZoom={100}
          setSupportMultipleWindows={false}
        />

        {isSelecting && (
          <FloatBox
            className="absolute top-2 self-center"
            style={{ zIndex: 30 }}
          >
            {[
              {
                label: tr("terminal.xterm.xtermTerminalView.copy"),
                onPress: copySelection,
              },
              {
                label: tr("terminal.xterm.xtermTerminalView.selectAll"),
                onPress: selectAll,
              },
              {
                label: tr("terminal.xterm.xtermTerminalView.cancel"),
                onPress: clearSelection,
              },
            ].map((action) => (
              <Button
                key={action.label}
                variant="ghost"
                focusable={false}
                onPress={action.onPress}
              >
                {action.label}
              </Button>
            ))}
          </FloatBox>
        )}

        {showScrollToBottomButton && hasData && (
          <FloatBox
            className="absolute bottom-4 right-4"
            style={{ zIndex: 20 }}
          >
            <IconButton
              icon={ChevronDownIcon}
              label={tr("terminal.xterm.xtermTerminalView.scrollToBottom")}
              focusable={false}
              onPress={() => {
                setShowScrollToBottomButton(false);
                inject("window.resetScroll && window.resetScroll()");
              }}
            />
          </FloatBox>
        )}
      </View>
    );
  },
);
