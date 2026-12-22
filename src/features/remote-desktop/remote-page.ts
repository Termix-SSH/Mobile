import { inlineJson } from "@/utils/webview";
import type { RemoteDesktopSize } from "./remoteDesktopSize";
import { tunnelWatchScript } from "./resume";
import { SOCKET_SHIM_SCRIPT } from "./tunnel-bridge";
import { VIEWPORT_SCRIPT } from "./viewport";

/** The page that runs guacamole-common-js and takes the touch gestures. */
export function buildRemoteDesktopPage({
  guacamoleJs,
  pageColor,
  bridged,
  wsUrl,
  size,
}: {
  guacamoleJs: string;
  pageColor: string;
  bridged: boolean;
  wsUrl: string;
  size: RemoteDesktopSize;
}): string {
  return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <style>
    html, body {
      width: 100%; height: 100%;
      margin: 0; padding: 0;
      overflow: hidden;
      background: ${pageColor};
      touch-action: none;
      /* A held trackpad click must not select or drag the page on iPadOS. */
      -webkit-user-select: none;
      user-select: none;
      -webkit-touch-callout: none;
      -webkit-user-drag: none;
    }
    #display {
      position: absolute;
      top: 0; left: 0;
      width: 100%; height: 100%;
      overflow: hidden;
    }
    #display > div {
      position: absolute;
      top: 0; left: 0;
      transform-origin: top left;
    }
  </style>
  <script>${guacamoleJs}</script>
  ${bridged ? `<script>${SOCKET_SHIM_SCRIPT}</script>` : ""}
</head>
<body>
  <div id="display"></div>
  <script>
    (function () {
      const wsUrl = ${inlineJson(wsUrl)};
      const displayContainer = document.getElementById('display');
      const post = (p) => window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify(p));

      if (!window.Guacamole) { post({ type: 'error', message: 'Guacamole client failed to load' }); return; }

      const tunnel = new Guacamole.WebSocketTunnel(wsUrl);
      const client = new Guacamole.Client(tunnel);
${tunnelWatchScript()}
      const display = client.getDisplay();
      const displayElement = display.getElement();
      displayContainer.appendChild(displayElement);

      // The server owns the framebuffer size, especially for fixed-size VNC.
      let remoteW = ${JSON.stringify(size.width)};
      let remoteH = ${JSON.stringify(size.height)};
      let remoteDpi = ${JSON.stringify(size.dpi ?? 0)};
      let zoom = 1; // Relative to fit-to-screen, not framebuffer pixels.
      let panX = 0;
      let panY = 0;
${VIEWPORT_SCRIPT}
      const applyTransform = () => {
        const scale = fitScale() * zoom;
        display.scale(scale);
        displayElement.style.transform = 'translate(' + (-panX * scale) + 'px,' + (-panY * scale) + 'px)';
      };
      display.onresize = (width, height) => {
        if (width <= 0 || height <= 0) return;
        remoteW = width;
        remoteH = height;
        clampPan();
        applyTransform();
      };
      window.addEventListener('resize', () => {
        clampPan();
        applyTransform();
      });

      // ── Touch mode ───────────────────────────────────────────────────────
      let currentMode = 'touch';

      const sendMouseAt = (vx, vy, left, right, scrollUp, scrollDown) => {
        const r = toRemote(vx, vy);
        const rx = Math.round(Math.max(0, Math.min(remoteW, r.x)));
        const ry = Math.round(Math.max(0, Math.min(remoteH, r.y)));
        client.sendMouseState(new Guacamole.Mouse.State(rx, ry, !!left, false, !!right, !!scrollUp, !!scrollDown));
      };

      // ── Trackpad mode ────────────────────────────────────────────────────
      let mouseRX = remoteW / 2, mouseRY = remoteH / 2;
      const SENS = 1.8;

      const sendMouseCursor = (left, right) => {
        client.sendMouseState(new Guacamole.Mouse.State(
          Math.round(Math.max(0, Math.min(remoteW, mouseRX))),
          Math.round(Math.max(0, Math.min(remoteH, mouseRY))),
          !!left, false, !!right, false, false
        ));
      };

      // ── Pinch / pan state ────────────────────────────────────────────────
      let pinchDist0 = null, pinchZoom0 = 1, pinchPanX0 = 0, pinchPanY0 = 0;
      let pinchMidX0 = 0, pinchMidY0 = 0;
      let isPinching = false;

      // ── Single touch state ───────────────────────────────────────────────
      let tpX = 0, tpY = 0, tpTime = 0, tpMoved = false;
      let tfTimer = null;
      // A second finger went down during this gesture: no single-finger tap.
      let multiTouch = false;
      const TAP_MS = 350;
      const TAP_MOVE_PX = 8;

      const dist2 = (e) => {
        const dx = e.touches[1].clientX - e.touches[0].clientX;
        const dy = e.touches[1].clientY - e.touches[0].clientY;
        return Math.sqrt(dx * dx + dy * dy);
      };

      // Two-finger drag state (for scroll and viewport pan)
      let twoFingerLastX = 0, twoFingerLastY = 0;
      let isScrolling = false; // two-finger drag without pinch distance change
      let scrollAccum = 0;     // accumulated px before firing a scroll tick
      const SCROLL_PX = 40;    // px of two-finger drag per one scroll tick

      displayContainer.addEventListener('touchstart', (e) => {
        e.preventDefault();

        if (e.touches.length >= 2) multiTouch = true;

        if (e.touches.length === 2) {
          isPinching = false;
          isScrolling = false;
          scrollAccum = 0;
          pinchDist0 = dist2(e);
          pinchZoom0 = zoom;
          pinchPanX0 = panX;
          pinchPanY0 = panY;
          pinchMidX0 = (e.touches[0].clientX + e.touches[1].clientX) / 2;
          pinchMidY0 = (e.touches[0].clientY + e.touches[1].clientY) / 2;
          twoFingerLastX = pinchMidX0;
          twoFingerLastY = pinchMidY0;
          if (currentMode === 'trackpad') {
            tfTimer = setTimeout(() => { tfTimer = null; }, 300);
          }
          return;
        }

        if (e.touches.length === 1) {
          multiTouch = false;
          tpX = e.touches[0].clientX;
          tpY = e.touches[0].clientY;
          tpTime = Date.now();
          tpMoved = false;
        }
      }, { passive: false });

      displayContainer.addEventListener('touchmove', (e) => {
        e.preventDefault();

        if (e.touches.length === 2 && pinchDist0 !== null) {
          const d = dist2(e);
          const midX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
          const midY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
          const distDelta = Math.abs(d - pinchDist0);

          if (distDelta > 8 || isPinching) {
            // ── Pinch to zoom ─────────────────────────────────────────────
            if (!isPinching) {
              // Zoom around what is under the fingers now: a pan before the
              // pinch may have hit an edge. The distance baseline stays.
              pinchPanX0 = panX;
              pinchPanY0 = panY;
              pinchMidX0 = midX;
              pinchMidY0 = midY;
            }
            isPinching = true;
            isScrolling = false;
            if (tfTimer) { clearTimeout(tfTimer); tfTimer = null; }

            const newZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, pinchZoom0 * (d / pinchDist0)));
            const fixedRX = pinchPanX0 + pinchMidX0 / (fitScale() * pinchZoom0);
            const fixedRY = pinchPanY0 + pinchMidY0 / (fitScale() * pinchZoom0);
            panX = fixedRX - midX / (fitScale() * newZoom);
            panY = fixedRY - midY / (fitScale() * newZoom);
            zoom = newZoom;
            clampPan();
            applyTransform();
            post({ type: 'zoomChange', zoom: Math.round(zoom * 10) / 10 });
          } else {
            // ── Two-finger drag: pan when the desktop overflows, else scroll ──
            isScrolling = true;
            if (tfTimer) { clearTimeout(tfTimer); tfTimer = null; }
            const dragDX = midX - twoFingerLastX;
            const dragDY = midY - twoFingerLastY;
            twoFingerLastX = midX;
            twoFingerLastY = midY;

            if (!fitsInView()) {
              // Pan the viewport in both pointer modes
              scrollAccum = 0;
              panBy(dragDX, dragDY);
              applyTransform();
            } else {
              // Scroll wheel: accumulate drag and fire one tick per SCROLL_PX
              scrollAccum += dragDY;
              if (Math.abs(scrollAccum) >= SCROLL_PX) {
                const scrollUp = scrollAccum > 0;
                scrollAccum = 0;
                const tx = e.touches[0].clientX, ty = e.touches[0].clientY;
                sendMouseAt(tx, ty, false, false, scrollUp, !scrollUp);
                setTimeout(() => sendMouseAt(tx, ty, false, false, false, false), 30);
              }
            }
          }
          return;
        }

        if (e.touches.length !== 1) return;
        const tx = e.touches[0].clientX, ty = e.touches[0].clientY;
        const moved =
          Math.abs(tx - tpX) > TAP_MOVE_PX ||
          Math.abs(ty - tpY) > TAP_MOVE_PX;

        if (currentMode === 'touch') {
          // Single finger always drives the remote mouse (click+drag), even when zoomed.
          // The coordinate mapping (toRemote) already accounts for pan+zoom.
          sendMouseAt(tx, ty, false, false, false, false);
          if (moved) tpMoved = true;
        } else {
          // Trackpad: relative movement
          const rdx = (tx - tpX) * SENS * 1 / (fitScale() * zoom);
          const rdy = (ty - tpY) * SENS * 1 / (fitScale() * zoom);
          tpX = tx; tpY = ty;
          if (Math.abs(rdx) > 0.5 || Math.abs(rdy) > 0.5) tpMoved = true;
          mouseRX = Math.max(0, Math.min(remoteW, mouseRX + rdx));
          mouseRY = Math.max(0, Math.min(remoteH, mouseRY + rdy));
          sendMouseCursor(false, false);
        }
      }, { passive: false });

      displayContainer.addEventListener('touchend', (e) => {
        e.preventDefault();
        if (e.touches.length < 2) { pinchDist0 = null; isPinching = false; isScrolling = false; }

        const dur = Date.now() - tpTime;

        if (currentMode === 'touch') {
          // Tap (no movement, quick) = click
          if (!multiTouch && !tpMoved && dur < TAP_MS && e.changedTouches.length === 1 && e.touches.length === 0) {
            const tx = e.changedTouches[0].clientX, ty = e.changedTouches[0].clientY;
            sendMouseAt(tx, ty, true, false, false, false);
            setTimeout(() => sendMouseAt(tx, ty, false, false, false, false), 60);
          }
        } else {
          // Trackpad
          if (e.touches.length === 0) {
            if (!multiTouch && !tpMoved && dur < TAP_MS && e.changedTouches.length === 1) {
              sendMouseCursor(true, false);
              setTimeout(() => sendMouseCursor(false, false), 60);
            }
            if (tfTimer !== null && !isPinching) {
              clearTimeout(tfTimer); tfTimer = null;
              sendMouseCursor(false, true);
              setTimeout(() => sendMouseCursor(false, false), 60);
            }
          }
        }
        if (e.touches.length === 0) multiTouch = false;
      }, { passive: false });

      // ── Hardware pointer (iPad trackpad, Bluetooth mouse) ────────────────
      // A trackpad or mouse reaches the web view as mouse events, not touch
      // events, so none of the handlers above see it. Guacamole.Mouse maps
      // mousemove/mousedown/mouseup and the wheel to mouse states, and drops
      // the synthetic mouse events Safari fires after a touch, so the finger
      // gestures above and this layer do not double-fire.
      const hardwareMouse = new Guacamole.Mouse(displayContainer);
      hardwareMouse.onEach(['mousedown', 'mousemove', 'mouseup'], (e) => {
        // Only legacy handlers cancel the DOM event, so do it here, or a held
        // click starts a text selection or drag in the web view.
        e.preventDefault();
        const st = e.state;
        sendMouseAt(st.x, st.y, st.left, st.right, st.up, st.down);
        // Keep the virtual trackpad cursor where the real pointer left it so
        // a finger tap afterwards lands at the same spot.
        if (currentMode === 'trackpad') {
          const r = toRemote(st.x, st.y);
          mouseRX = Math.max(0, Math.min(remoteW, r.x));
          mouseRY = Math.max(0, Math.min(remoteH, r.y));
        }
      });

      // ── termixRemote API ─────────────────────────────────────────────────
      window.termixRemote = {
        sendKeysym: (k) => { client.sendKeyEvent(1, k); client.sendKeyEvent(0, k); },
        sendKeysyms: (ks) => {
          ks.forEach((k) => client.sendKeyEvent(1, k));
          ks.slice().reverse().forEach((k) => client.sendKeyEvent(0, k));
        },
        resize: (w, h, dpi) => {
          if (dpi) remoteDpi = dpi;
          const width = Math.max(1, Math.round(w));
          const height = Math.max(1, Math.round(h));
          // sendSize drops the dpi, so the session would fall back to 100% scale.
          if (remoteDpi) tunnel.sendMessage('size', width, height, remoteDpi);
          else client.sendSize(width, height);
        },
        sendText: (text) => {
          Array.from(text).forEach((ch) => {
            const cp = ch.codePointAt(0);
            if (!cp) return;
            const ks = cp <= 0xff ? cp : (0x01000000 | cp);
            client.sendKeyEvent(1, ks); client.sendKeyEvent(0, ks);
          });
        },
        setMouseMode: (mode) => {
          currentMode = mode;
          if (mode === 'trackpad') {
            mouseRX = remoteW / 2;
            mouseRY = remoteH / 2;
          }
        },
        resetZoom: () => {
          zoom = 1; panX = 0; panY = 0; isPinching = false;
          applyTransform();
          post({ type: 'zoomChange', zoom: 1 });
        },
        sendWithModifiers: (keysym, mods) => {
          const down = [];
          if (mods.ctrl)  down.push(0xffe3);
          if (mods.alt)   down.push(0xffe9);
          if (mods.shift) down.push(0xffe1);
          if (mods.win)   down.push(0xffeb);
          down.push(keysym);
          down.forEach((k) => client.sendKeyEvent(1, k));
          down.slice().reverse().forEach((k) => client.sendKeyEvent(0, k));
        },
      };

      client.onstatechange = (state) => {
        if (state === Guacamole.Client.State.CONNECTED) {
          post({ type: 'state', state: 'connected' });
        } else if (state === Guacamole.Client.State.DISCONNECTED || state === Guacamole.Client.State.DISCONNECTING) {
          post({ type: 'state', state: 'disconnected' });
        }
      };
      client.onerror = (err) => {
        post({
          type: 'error',
          code: err && typeof err.code === 'number' ? err.code : undefined,
          message: err && err.message ? err.message : 'Remote session failed',
        });
      };

      window.addEventListener('beforeunload', () => client.disconnect());
      client.connect('');
      post({ type: 'state', state: 'connecting' });
    })();
  </script>
</body>
</html>`;
}
