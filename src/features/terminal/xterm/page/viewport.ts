/** Script: fitting the terminal to the app's view, and touch scrolling. */
export const viewportScript = (
  baseFontSize: number,
) => `    function handleResize() {
      fitAddon.fit();
      if (window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(JSON.stringify({
          type: 'resize',
          data: { cols: terminal.cols, rows: terminal.rows }
        }));
      }
    }

    var lastViewportHeight = null;
    function applyViewportHeight(px, force) {
      var el = document.getElementById('terminal');
      if (!el || !px || px <= 0) return;
      if (!force && Math.abs(px - (lastViewportHeight || 0)) < 1) return;
      lastViewportHeight = px;

      // px is the RN-measured height of the whole WebView; body's vertical
      // padding has to come off before sizing #terminal, or the fit addon
      // rounds up a row that then gets clipped.
      var bodyStyle = window.getComputedStyle(document.body);
      var vPad = (parseFloat(bodyStyle.paddingTop) || 0) +
                 (parseFloat(bodyStyle.paddingBottom) || 0);
      el.style.height = Math.max(0, px - vPad) + 'px';
      el.style.minHeight = '0px';

      try {
        fitAddon.fit();
        if (window.ReactNativeWebView) {
          window.ReactNativeWebView.postMessage(JSON.stringify({
            type: 'resize',
            data: { cols: terminal.cols, rows: terminal.rows }
          }));
        }
        // If the user was scrolled near the bottom, keep them pinned there so
        // the prompt/TUI input row stays visible after the resize.
        try {
          if (terminal.buffer.active.viewportY >= terminal.buffer.active.baseY - 1) {
            terminal.scrollToBottom();
          }
        } catch(e2) {}
      } catch(e) {}
    }
    window.setTerminalViewportHeight = function(px) {
      applyViewportHeight(px, false);
    }

    // Re-fit using the last RN-measured viewport height (if known) instead of
    // the possibly-stale 100vh, so RN-driven resizes (keyboard, orientation,
    // chrome show/hide) keep the row count in sync with the visible area.
    window.nativeFit = function() {
      if (lastViewportHeight) {
        applyViewportHeight(lastViewportHeight, true);
      } else {
        try { handleResize(); } catch(e) {}
      }
    }

    window.addEventListener('resize', function() {
      // Prefer the RN-measured height; fall back to the WebView's own viewport
      // when RN hasn't measured yet (e.g. initial load before onLayout).
      if (lastViewportHeight) {
        applyViewportHeight(lastViewportHeight, true);
      } else {
        try { handleResize(); } catch(e) {}
      }
    });

    window.addEventListener('orientationchange', function() {
      setTimeout(handleResize, 100);
    });

    // Touch-scroll for both the normal scrollback and TUI alternate-screen
    // buffers. Instead of calling terminal.scrollLines() (which is a no-op on
    // the alt buffer that Claude Code / Codex run in), synthesize a wheel
    // event on the xterm root element: xterm then routes it either to the
    // scrollback (normal buffer) or to SGR mouse / arrow-key sequences the TUI
    // understands (alternate buffer with/without mouse tracking).
    // touchmove is non-passive so we can preventDefault and stop the native
    // WebView/page from hijacking the swipe (especially up-swipe when the
    // alt buffer is already at its top).
    (function() {
      var scrollTouchY = null;
      var scrollStartX = 0;
      var scrollStartY = 0;
      var pendingLines = 0;
      // Fling: finger velocity in lines/ms, sampled over the last moves.
      var velocity = 0;
      var lastMoveTime = 0;
      var flingFrame = null;
      function stopFling() {
        if (flingFrame !== null) cancelAnimationFrame(flingFrame);
        flingFrame = null;
      }
      function resetScroll() {
        scrollTouchY = null;
        pendingLines = 0;
        velocity = 0;
      }
      var lineH = terminal._core._renderService.dimensions.css.cell.height || ${baseFontSize * 1.2};

      // Send lines of wheel input at the gesture's start position, like a
      // resting mouse pointer. Without clientX/clientY xterm encodes it at
      // cell 1;1, so TUIs with several panes (herdr, tmux) scrolled the
      // top-left one instead of the touched one. With mouse tracking on,
      // xterm sends one report per wheel event regardless of deltaY, so
      // dispatch one event per line there.
      function sendWheelLines(lines) {
        var perEvent = terminal.modes.mouseTrackingMode !== 'none';
        var count = perEvent ? Math.abs(lines) : 1;
        var delta = perEvent ? Math.sign(lines) : lines;
        try {
          withStdin(function() {
            for (var i = 0; i < count; i++) {
              terminal.element.dispatchEvent(new WheelEvent('wheel', {
                deltaY: delta,
                deltaMode: WheelEvent.DOM_DELTA_LINE,
                clientX: scrollStartX,
                clientY: scrollStartY,
                cancelable: true
              }));
            }
          });
        } catch(e2) {
          console.warn('[Terminal] touch scroll failed', e2);
        }
      }

      function addLines(amount) {
        pendingLines += amount;
        var whole = Math.trunc(pendingLines);
        if (whole !== 0) {
          pendingLines -= whole;
          wheelSentThisGesture = true;
          sendWheelLines(whole);
        }
      }

      terminalElement.addEventListener('touchstart', function(e) {
        // Any new touch stops a running fling.
        stopFling();
        if (e.touches.length === 1) {
          scrollTouchY = e.touches[0].clientY;
          scrollStartX = e.touches[0].clientX;
          scrollStartY = scrollTouchY;
          pendingLines = 0;
          velocity = 0;
          lastMoveTime = performance.now();
        } else {
          // A second finger ends the scroll gesture; do not resume it with a
          // jump when one finger lifts.
          resetScroll();
        }
      }, { passive: true, capture: true });
      terminalElement.addEventListener('touchmove', function(e) {
        if (scrollTouchY === null || e.touches.length !== 1) return;
        // While the user is text-selecting, leave the gesture alone so xterm's
        // selection drag can track the finger.
        if (selectDragActive) {
          return;
        }
        // Claim the gesture so WKWebView / Android WebView do not scroll the
        // whole page when the terminal content cannot scroll further.
        try { e.preventDefault(); } catch(e3) {}
        var now = performance.now();
        var dy = scrollTouchY - e.touches[0].clientY;
        scrollTouchY = e.touches[0].clientY;
        var dt = Math.max(1, now - lastMoveTime);
        lastMoveTime = now;
        // Smooth the velocity so one jittery sample does not dominate.
        velocity = 0.8 * (dy / lineH / dt) + 0.2 * velocity;
        addLines(dy / lineH);
      }, { passive: false, capture: true });
      terminalElement.addEventListener('touchend', function() {
        var v = velocity;
        var released = scrollTouchY !== null &&
          performance.now() - lastMoveTime < 80;
        resetScroll();
        // Keep scrolling with decaying speed after a quick swipe.
        if (!released || Math.abs(v) < 0.005) return;
        var last = performance.now();
        function step(now) {
          var dt = Math.min(64, now - last);
          last = now;
          addLines(v * dt);
          v *= Math.pow(0.996, dt);
          if (Math.abs(v) < 0.002) {
            flingFrame = null;
            pendingLines = 0;
            return;
          }
          flingFrame = requestAnimationFrame(step);
        }
        flingFrame = requestAnimationFrame(step);
      }, { passive: true, capture: true });
      terminalElement.addEventListener('touchcancel', function() {
        stopFling();
        resetScroll();
      }, { passive: true, capture: true });
    })();

`;
