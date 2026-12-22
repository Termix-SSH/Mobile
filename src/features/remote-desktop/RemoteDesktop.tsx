import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Keyboard,
  PixelRatio,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { webFill, WebView, type WebViewHandle } from "@/ui/web-view";
import { LOCAL_PAGE_ORIGINS, stayOnLocalPage } from "@/utils/webview";
import { resolveRemoteDesktopSize } from "./remoteDesktopSize";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SyncIcon } from "@/ui/icons";
import type { SSHHost } from "@/types";
import { useTheme, useThemeColor } from "@/contexts/ThemeContext";
import { Button, Surface, TOOL_ROW_HEIGHT } from "@/ui";
import type { SessionTabStatus } from "@/core/features/types";
import {
  hiddenInput,
  RdpSignInSheet,
  RemoteCover,
  RemoteKeyStrip,
  RemoteSettingsSheet,
  type MouseMode,
} from "./RemoteChrome";
import { useRemoteSession } from "./useRemoteSession";
import { t as tr } from "@/i18n";

export type RemoteDesktopProtocol = "rdp" | "vnc" | "telnet";

interface RemoteDesktopProps {
  host: SSHHost;
  isVisible: boolean;
  title: string;
  protocol?: RemoteDesktopProtocol;
  onClose?: () => void;
  onStatus?: (status: SessionTabStatus) => void;
}

export function RemoteDesktop({
  host,
  isVisible,
  title,
  protocol,
  onStatus,
}: RemoteDesktopProps) {
  const color = useThemeColor();
  const { isDark } = useTheme();
  const { bottom: safeBottom } = useSafeAreaInsets();

  // Only the first color: the page would start over with a new one.
  const [pageColor] = useState(() => color("content"));

  // True available size measured from onLayout - avoids using full window
  // height which includes areas already consumed by the tab bar and insets.
  const [availableSize, setAvailableSize] = useState<{
    w: number;
    h: number;
  } | null>(null);
  const availableSizeRef = useRef<{ w: number; h: number } | null>(null);
  const containerRef = useRef<View>(null);

  const handleContainerLayout = useCallback((e: any) => {
    const { width: lw, height: lh } = e.nativeEvent.layout;
    const w = Math.round(lw);
    const h = Math.round(lh);
    availableSizeRef.current = { w, h };
    setAvailableSize({ w, h });
  }, []);

  const webViewRef = useRef<WebViewHandle>(null);
  const inputRef = useRef<TextInput>(null);

  const [mouseMode, setMouseMode] = useState<MouseMode>("touch");
  const [showSettingsSheet, setShowSettings] = useState(false);
  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  // Track keyboard visibility - use the raw keyboard height minus the bottom
  // margin that Sessions.tsx already applies (tab bar + safe area insets).
  // We get the container's page position at show-time to compute exact overlap.
  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", (e) => {
      setIsKeyboardOpen(true);
      setKeyboardHeight(e.endCoordinates.height);
    });
    const hide = Keyboard.addListener("keyboardDidHide", () => {
      setIsKeyboardOpen(false);
      setKeyboardHeight(0);
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const {
    connectionState,
    errorMessage,
    login,
    resolvedProtocol,
    connect,
    cancelPrompt,
    reconnect,
    fail,
    handleMessage,
    htmlContent,
    webViewKey,
    zoomLevel,
    setZoomLevel,
  } = useRemoteSession({
    host,
    protocol,
    onStatus,
    pageColor,
    webViewRef,
    availableSizeRef,
  });

  // ── JS bridge helpers ─────────────────────────────────────────────────────

  const inject = useCallback((script: string) => {
    webViewRef.current?.injectJavaScript(`${script}; true;`);
  }, []);

  const sendKeysym = useCallback(
    (k: number) =>
      inject(`window.termixRemote && window.termixRemote.sendKeysym(${k})`),
    [inject],
  );

  const sendKeysyms = useCallback(
    (ks: number[]) =>
      inject(
        `window.termixRemote && window.termixRemote.sendKeysyms(${JSON.stringify(ks)})`,
      ),
    [inject],
  );

  const sendText = useCallback(
    (t: string) =>
      inject(
        `window.termixRemote && window.termixRemote.sendText(${JSON.stringify(t)})`,
      ),
    [inject],
  );

  const resetZoom = useCallback(() => {
    inject("window.termixRemote && window.termixRemote.resetZoom()");
    setZoomLevel(1.0);
  }, [inject]);

  const canSendInput = connectionState === "connected";
  const protocolLabel = (
    protocol ??
    host.connectionType ??
    "rdp"
  ).toUpperCase();

  // The keyboard height event is from the screen bottom. Our container's bottom
  // already sits the session tab bar + safeBottom above the screen bottom
  // (applied by Sessions.tsx). The actual overlap on our container is:
  const kbOverlap = Math.max(0, keyboardHeight - TOOL_ROW_HEIGHT - safeBottom);

  // Match the remote to the space we have when connected or rotated. The
  // keyboard only shrinks the view, which refits, so the desktop keeps its size.
  useEffect(() => {
    if (!canSendInput || !availableSize) return;
    const size = resolveRemoteDesktopSize(
      host.guacamoleConfig,
      availableSize.w,
      Math.max(1, availableSize.h - TOOL_ROW_HEIGHT),
      resolvedProtocol === "rdp" ? PixelRatio.get() : 1,
    );
    inject(
      `window.termixRemote && window.termixRemote.resize(${size.width}, ${size.height}, ${size.dpi ?? 0})`,
    );
  }, [
    canSendInput,
    availableSize,
    inject,
    host.guacamoleConfig,
    resolvedProtocol,
  ]);

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <Surface
      collapsable={false}
      ref={containerRef}
      pointerEvents={isVisible ? "auto" : "none"}
      style={[
        StyleSheet.absoluteFill,
        // No zIndex change: Fabric would re-insert this view for it.
        { opacity: isVisible ? 1 : 0 },
      ]}
      onLayout={handleContainerLayout}
    >
      <RdpSignInSheet
        visible={isVisible && connectionState === "awaiting-credentials"}
        description={
          errorMessage
            ? tr("remoteDesktop.theyWillNotBeSaved", { errorMessage })
            : tr("remoteDesktop.enterCredentialsForTheyWill", { title })
        }
        initialUsername=""
        initialDomain={login.domain}
        onCancel={cancelPrompt}
        onConnect={(credentials) => void connect(credentials)}
      />

      {/* WebView */}
      {htmlContent ? (
        <WebView
          key={`rdp-${host.id}-${webViewKey}`}
          ref={webViewRef}
          source={{ html: htmlContent }}
          originWhitelist={LOCAL_PAGE_ORIGINS}
          onShouldStartLoadWithRequest={stayOnLocalPage}
          style={webFill(pageColor)}
          containerStyle={{
            position: "absolute",
            top: TOOL_ROW_HEIGHT,
            left: 0,
            right: 0,
            bottom: kbOverlap,
          }}
          javaScriptEnabled
          domStorageEnabled
          scalesPageToFit={false}
          allowsInlineMediaPlayback
          cacheEnabled={false}
          cacheMode="LOAD_NO_CACHE"
          androidLayerType="hardware"
          onMessage={handleMessage}
          onError={(e) => fail(e.nativeEvent.description)}
          onHttpError={(e) => fail(`HTTP ${e.nativeEvent.statusCode}`)}
          // Leave the scroll view on: iPadOS only turns trackpad scrolling into
          // wheel events while it is. The page can't scroll, and bounces is off.
          overScrollMode="never"
          bounces={false}
          showsHorizontalScrollIndicator={false}
          showsVerticalScrollIndicator={false}
          setSupportMultipleWindows={false}
        />
      ) : null}

      {(connectionState === "connecting" || connectionState === "idle") && (
        <RemoteCover
          busy
          title={tr("remoteDesktop.connectingTo", { protocol: protocolLabel })}
          detail={title}
        />
      )}

      {(connectionState === "failed" || connectionState === "disconnected") && (
        <RemoteCover
          title={
            connectionState === "failed"
              ? tr("remoteDesktop.connectionFailed")
              : tr("remoteDesktop.disconnected")
          }
          detail={errorMessage}
        >
          <Button onPress={reconnect} icon={<SyncIcon />}>
            {tr("remoteDesktop.reconnect")}
          </Button>
        </RemoteCover>
      )}

      {/* Hidden text input for keyboard */}
      <TextInput
        ref={inputRef}
        value=""
        onChangeText={(text) => {
          if (text) sendText(text);
        }}
        onKeyPress={({ nativeEvent }) => {
          if (nativeEvent.key === "Backspace") sendKeysym(0xff08);
        }}
        onSubmitEditing={() => {
          sendKeysym(0xff0d);
          // Re-focus so the keyboard stays open after Enter
          setTimeout(() => inputRef.current?.focus(), 10);
        }}
        blurOnSubmit={false}
        returnKeyType="send"
        autoCapitalize="none"
        autoCorrect={false}
        spellCheck={false}
        keyboardAppearance={isDark ? "dark" : "light"}
        style={hiddenInput}
      />

      {canSendInput && (
        <RemoteKeyStrip
          keyboardOpen={isKeyboardOpen}
          onKeyboard={() => inputRef.current?.focus()}
          send={sendKeysyms}
          onSettings={() => setShowSettings(true)}
        />
      )}

      <RemoteSettingsSheet
        visible={showSettingsSheet}
        onClose={() => setShowSettings(false)}
        mouseMode={mouseMode}
        onMouseMode={(m) => {
          setMouseMode(m);
          inject(
            `window.termixRemote && window.termixRemote.setMouseMode('${m}')`,
          );
        }}
        zoom={zoomLevel}
        onResetZoom={resetZoom}
      />
    </Surface>
  );
}
