import type { TerminalConfig } from "@/types";

/** Script: long press selection, its handles, and taps. */
export const selectionScript = ({
  terminalConfig,
  accent,
}: {
  terminalConfig: Partial<TerminalConfig>;
  accent: string;
}) => `    // Touch text selection. xterm only selects with a mouse, so long-press
    // selects a word, dragging extends it, and the two handles resize it.
    let isCurrentlySelecting = false;
    let selectDragActive = false;
    let longPressTimeout = null;
    let touchStartX = 0;
    let touchStartY = 0;
    let touchStartTime = 0;
    let hasMoved = false;
    let multiTouchSeen = false;
    // Set by the touch-scroll handler once a wheel step was sent, so a gesture
    // that scrolled is never also reported as a click.
    let wheelSentThisGesture = false;
    const doubleTapTab = ${terminalConfig.doubleTapTab ? "true" : "false"};
    let lastTapTime = 0;
    let lastTapX = 0;
    let lastTapY = 0;
    let wordStart = null;
    let wordEnd = null;
    let selStart = null;
    let selEnd = null;

    const HANDLE_SIZE = 40;
    const handleStyle = document.createElement('style');
    handleStyle.textContent =
      '.sel-handle{position:fixed;width:' + HANDLE_SIZE + 'px;height:' + HANDLE_SIZE + 'px;display:none;z-index:50;touch-action:none;}' +
      '.sel-handle .knob{position:absolute;top:2px;width:18px;height:18px;background:${accent};}' +
      '.sel-handle.start .knob{right:' + (HANDLE_SIZE / 2 - 1) + 'px;border-radius:50% 0 50% 50%;}' +
      '.sel-handle.end .knob{left:' + (HANDLE_SIZE / 2 - 1) + 'px;border-radius:0 50% 50% 50%;}';
    document.head.appendChild(handleStyle);

    function makeHandle(kind) {
      const el = document.createElement('div');
      el.className = 'sel-handle ' + kind;
      const knob = document.createElement('div');
      knob.className = 'knob';
      el.appendChild(knob);
      document.body.appendChild(el);
      return el;
    }
    const startHandle = makeHandle('start');
    const endHandle = makeHandle('end');

    function postToRN(type, data) {
      if (window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(JSON.stringify({ type: type, data: data || {} }));
      }
    }

    function postSelection() {
      postToRN('selectionChanged', { text: terminal.getSelection() || '' });
    }

    function screenRect() {
      const screen = terminal.element.querySelector('.xterm-screen') || terminal.element;
      return screen.getBoundingClientRect();
    }

    function cellSize() {
      return terminal._core._renderService.dimensions.css.cell;
    }

    // Column snaps to the nearest cell edge so handles land between letters.
    function edgeFromPoint(x, y) {
      const rect = screenRect();
      const cell = cellSize();
      let col = Math.round((x - rect.left) / cell.width);
      let row = Math.floor((y - rect.top) / cell.height);
      col = Math.max(0, Math.min(terminal.cols, col));
      row = Math.max(0, Math.min(terminal.rows - 1, row));
      return { col: col, row: row + terminal.buffer.active.viewportY };
    }

    function cellFromPoint(x, y) {
      const rect = screenRect();
      const cell = cellSize();
      let col = Math.floor((x - rect.left) / cell.width);
      let row = Math.floor((y - rect.top) / cell.height);
      col = Math.max(0, Math.min(terminal.cols - 1, col));
      row = Math.max(0, Math.min(terminal.rows - 1, row));
      return { col: col, row: row + terminal.buffer.active.viewportY };
    }

    function isWordChar(ch) {
      return !!ch && ' "()[]{}<>|;,'.indexOf(ch) === -1 && ch !== "'" && ch.charCodeAt(0) !== 96;
    }

    function wordAt(pos) {
      const line = terminal.buffer.active.getLine(pos.row);
      if (!line) return { start: pos, end: pos };
      const text = line.translateToString(false);
      let s = pos.col;
      let e = pos.col;
      if (isWordChar(text[pos.col])) {
        while (s > 0 && isWordChar(text[s - 1])) s--;
        while (e < terminal.cols - 1 && isWordChar(text[e + 1])) e++;
      }
      return { start: { col: s, row: pos.row }, end: { col: e, row: pos.row } };
    }

    function before(a, b) {
      return a.row < b.row || (a.row === b.row && a.col < b.col);
    }

    function applySelection() {
      if (!selStart || !selEnd) return;
      const len = (selEnd.row - selStart.row) * terminal.cols + (selEnd.col - selStart.col) + 1;
      terminal.select(selStart.col, selStart.row, Math.max(1, len));
      updateHandles();
    }

    function placeHandle(el, pos, isStart) {
      const visRow = pos.row - terminal.buffer.active.viewportY;
      if (visRow < 0 || visRow >= terminal.rows) {
        el.style.display = 'none';
        return;
      }
      const rect = screenRect();
      const cell = cellSize();
      const x = rect.left + (isStart ? pos.col : pos.col + 1) * cell.width;
      const y = rect.top + (visRow + 1) * cell.height;
      el.style.left = (x - HANDLE_SIZE / 2) + 'px';
      el.style.top = y + 'px';
      el.style.display = 'block';
    }

    function updateHandles() {
      if (!isCurrentlySelecting || !selStart || !selEnd) {
        startHandle.style.display = 'none';
        endHandle.style.display = 'none';
        return;
      }
      placeHandle(startHandle, selStart, true);
      placeHandle(endHandle, selEnd, false);
    }

    function endSelection() {
      selectDragActive = false;
      wordStart = null;
      wordEnd = null;
      selStart = null;
      selEnd = null;
      if (terminal.hasSelection()) terminal.clearSelection();
      if (isCurrentlySelecting) {
        isCurrentlySelecting = false;
        postToRN('selectionEnd');
      }
      updateHandles();
    }

    function extendSelectionTo(pos) {
      if (!wordStart || !wordEnd) return;
      if (before(pos, wordStart)) {
        selStart = pos;
        selEnd = wordEnd;
      } else if (before(wordEnd, pos)) {
        selStart = wordStart;
        selEnd = pos;
      } else {
        selStart = wordStart;
        selEnd = wordEnd;
      }
      applySelection();
    }

    function bindHandle(el, isStart) {
      let offsetX = 0;
      let offsetY = 0;
      let scrollTimer = null;
      let lastX = 0;
      let lastY = 0;

      function moveTo(x, y) {
        if (!selStart || !selEnd) return;
        const edge = edgeFromPoint(x - offsetX, y - offsetY);
        if (isStart) {
          let pos = { col: Math.min(edge.col, terminal.cols - 1), row: edge.row };
          if (before(selEnd, pos)) pos = { col: selEnd.col, row: selEnd.row };
          selStart = pos;
        } else {
          let pos = { col: edge.col - 1, row: edge.row };
          if (pos.col < 0) {
            pos = pos.row > 0 ? { col: terminal.cols - 1, row: pos.row - 1 } : { col: 0, row: 0 };
          }
          if (before(pos, selStart)) pos = { col: selStart.col, row: selStart.row };
          selEnd = pos;
        }
        applySelection();
      }

      // Scroll while the handle is held past the top or bottom edge.
      function autoScroll() {
        const rect = screenRect();
        const y = lastY - offsetY;
        let dir = 0;
        if (y < rect.top) dir = -1;
        else if (y > rect.bottom) dir = 1;
        if (dir !== 0) {
          terminal.scrollLines(dir);
          moveTo(lastX, lastY);
        }
      }

      el.addEventListener('touchstart', (e) => {
        if (!e.touches || e.touches.length !== 1) return;
        e.preventDefault();
        e.stopPropagation();
        const t = e.touches[0];
        const r = el.getBoundingClientRect();
        const cell = cellSize();
        // Keep the gap between the finger and the selection edge constant.
        offsetX = t.clientX - (r.left + HANDLE_SIZE / 2);
        offsetY = t.clientY - (r.top - cell.height / 2);
        lastX = t.clientX;
        lastY = t.clientY;
        if (scrollTimer) clearInterval(scrollTimer);
        scrollTimer = setInterval(autoScroll, 80);
      }, { passive: false });

      el.addEventListener('touchmove', (e) => {
        if (!e.touches || e.touches.length !== 1) return;
        e.preventDefault();
        e.stopPropagation();
        lastX = e.touches[0].clientX;
        lastY = e.touches[0].clientY;
        moveTo(lastX, lastY);
      }, { passive: false });

      function finish(e) {
        try { e.preventDefault(); } catch(e2) {}
        e.stopPropagation();
        if (scrollTimer) clearInterval(scrollTimer);
        scrollTimer = null;
        postSelection();
      }
      el.addEventListener('touchend', finish, { passive: false });
      el.addEventListener('touchcancel', finish, { passive: false });
    }
    bindHandle(startHandle, true);
    bindHandle(endHandle, false);

    terminal.onScroll(updateHandles);
    terminal.onRender(updateHandles);

    terminalElement.addEventListener('touchstart', (e) => {
      if (!e.touches || e.touches.length !== 1) {
        if (longPressTimeout) clearTimeout(longPressTimeout);
        longPressTimeout = null;
        multiTouchSeen = true;
        return;
      }
      multiTouchSeen = false;
      wheelSentThisGesture = false;
      touchStartTime = Date.now();
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
      hasMoved = false;

      if (longPressTimeout) clearTimeout(longPressTimeout);
      longPressTimeout = setTimeout(() => {
        longPressTimeout = null;
        if (hasMoved) return;
        const word = wordAt(cellFromPoint(touchStartX, touchStartY));
        wordStart = word.start;
        wordEnd = word.end;
        selStart = wordStart;
        selEnd = wordEnd;
        selectDragActive = true;
        if (!isCurrentlySelecting) {
          isCurrentlySelecting = true;
          postToRN('selectionStart');
        }
        applySelection();
        postSelection();
      }, 400);
    }, { passive: true });

    terminalElement.addEventListener('touchmove', (e) => {
      if (!e.touches || e.touches.length === 0) return;
      const t = e.touches[0];
      if (selectDragActive) {
        try { e.preventDefault(); } catch(e2) {}
        extendSelectionTo(cellFromPoint(t.clientX, t.clientY));
        return;
      }
      if (Math.abs(t.clientX - touchStartX) > 10 || Math.abs(t.clientY - touchStartY) > 10) {
        hasMoved = true;
        if (longPressTimeout) {
          clearTimeout(longPressTimeout);
          longPressTimeout = null;
        }
      }
    }, { passive: false });

    terminalElement.addEventListener('touchend', (e) => {
      if (longPressTimeout) {
        clearTimeout(longPressTimeout);
        longPressTimeout = null;
      }
      if (selectDragActive) {
        // Stop the synthesized mouse events, xterm would clear the selection.
        try { e.preventDefault(); } catch(e2) {}
        selectDragActive = false;
        postSelection();
        return;
      }
      if (isCurrentlySelecting) {
        try { e.preventDefault(); } catch(e2) {}
        const isTap = !hasMoved && Date.now() - touchStartTime < 400;
        if (isTap) endSelection();
        return;
      }
      // Forward a plain tap as a left click to TUIs that enabled mouse
      // tracking (herdr, tmux, htop, ...). Feed xterm's mouse service
      // directly instead of dispatching DOM mouse events, which would focus
      // xterm and leak a focus-out report through the focus guard above.
      // Uses xterm internals (xterm 5.x bundled in assets/xterm).
      const isPlainTap = !hasMoved && !multiTouchSeen && !wheelSentThisGesture &&
        (!e.touches || e.touches.length === 0) &&
        Date.now() - touchStartTime < 400;
      if (isPlainTap && doubleTapTab) {
        const now = Date.now();
        const isDouble = now - lastTapTime < 300 &&
          Math.abs(touchStartX - lastTapX) < 30 && Math.abs(touchStartY - lastTapY) < 30;
        lastTapTime = isDouble ? 0 : now;
        lastTapX = touchStartX;
        lastTapY = touchStartY;
        if (isDouble) {
          try { e.preventDefault(); } catch(e2) {}
          forwardTerminalInput('\\t');
          return;
        }
      }
      if (isPlainTap && terminal.modes.mouseTrackingMode !== 'none') {
        try { e.preventDefault(); } catch(e2) {}
        sendTapClick(touchStartX, touchStartY);
      }
    }, { passive: false });

    function sendTapClick(clientX, clientY) {
      try {
        const core = terminal._core;
        const screen = core.screenElement;
        // Ignore taps in the padding around the grid instead of clamping them
        // onto the edge row (tmux status line, herdr footer).
        const rect = screen.getBoundingClientRect();
        if (clientX < rect.left || clientX >= rect.right ||
            clientY < rect.top || clientY >= rect.bottom) {
          return;
        }
        const pos = core._mouseService.getMouseReportCoords({ clientX: clientX, clientY: clientY }, screen);
        if (!pos) return;
        const base = { col: pos.col, row: pos.row, x: pos.x, y: pos.y,
          button: 0, ctrl: false, alt: false, shift: false };
        // triggerMouseEvent mutates its argument, so pass fresh objects.
        withStdin(function() {
          core.coreMouseService.triggerMouseEvent(Object.assign({}, base, { action: 1 }));
          core.coreMouseService.triggerMouseEvent(Object.assign({}, base, { action: 0 }));
        });
      } catch(err) {
        console.warn('[Terminal] tap-to-click failed', err);
      }
    }

    terminalElement.addEventListener('touchcancel', () => {
      multiTouchSeen = true;
      if (longPressTimeout) {
        clearTimeout(longPressTimeout);
        longPressTimeout = null;
      }
      if (selectDragActive) {
        selectDragActive = false;
        postSelection();
      }
    });

    // xterm drops the selection on its own sometimes (buffer switch, trim).
    terminal.onSelectionChange(() => {
      if (isCurrentlySelecting && !selectDragActive && !terminal.hasSelection()) {
        endSelection();
      }
    });

    window.selectAllTerminal = function() {
      wordStart = null;
      wordEnd = null;
      selStart = { col: 0, row: 0 };
      selEnd = { col: terminal.cols - 1, row: Math.max(0, terminal.buffer.active.length - 1) };
      if (!isCurrentlySelecting) {
        isCurrentlySelecting = true;
        postToRN('selectionStart');
      }
      applySelection();
      postSelection();
    };

    window.clearTerminalSelection = function() {
      endSelection();
    };

`;
