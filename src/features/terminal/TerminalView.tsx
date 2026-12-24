import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { Linking } from "react-native";
import { useReduceMotion } from "@/ui/motion";
import { FloatBox, IconButton, Surface } from "@/ui";
import { ChevronDownIcon } from "@/ui/icons";
import {
  TerminalView as NativeTerminalView,
  type ClipboardRequest,
  type StickyState,
  type TerminalKeyName,
  type TerminalSearchOptions,
  type TerminalSearchResult,
  type TerminalViewHandle,
} from "@/modules/termix-terminal";
import { fromBase64 } from "@/modules/termix-ssh/src/base64";
import { utf8Decode } from "@/core/db/bytes";
import { systemFontFamily } from "@/constants/fonts";
import { useThemeColor } from "@/contexts/ThemeContext";
import { useConfirm } from "@/ui/Confirm";
import { toast } from "@/utils/toast";
import type { TerminalSettings } from "./settings";
import {
  OutputBatcher,
  clipboardPrompt,
  isOpenableLink,
  linkPrompt,
} from "./output";
import { t } from "@/i18n";

export interface ModifierState {
  ctrl: StickyState;
  alt: StickyState;
}

export interface TerminalViewApi {
  /** Output that came through JS (relay, docker). Piped output never passes here. */
  write(text: string): void;
  paste(text: string): void;
  scrollToBottom(): void;
  copySelection(): void;
  selectAll(): void;
  focus(): void;
  blur(): void;
  /** Sizes the grid to the view again and draws. */
  refit(): void;
  sendKey(name: TerminalKeyName, shift?: boolean): void;
  typeText(text: string): void;
  toggleModifier(name: "ctrl" | "alt"): void;
  search(query: string, options?: TerminalSearchOptions): void;
  searchNext(): void;
  searchPrevious(): void;
  clearSearch(): void;
}

interface Props {
  settings: TerminalSettings;
  /** Native pipe the local SSH engine writes into. */
  pipeId?: string;
  /** Typed keys and terminal replies, as text. */
  onInput: (text: string) => void;
  onResize: (cols: number, rows: number) => void;
  onModifiers?: (state: ModifierState) => void;
  /** Pinch zoom picked a new base size. */
  onFontSize?: (size: number) => void;
  showScrollButton?: boolean;
  /** Report the prompt line for password fill and history. */
  watchPrompt?: boolean;
  /** False while the tab is hidden, so it redraws when shown again. */
  visible?: boolean;
  onPromptLine?: (line: string) => void;
  onSearch?: (result: TerminalSearchResult) => void;
  onTitle?: (title: string) => void;
  onMenu?: () => void;
  onShortcut?: (id: string) => void;
}

/** The native terminal every session renders, with its scroll button and prompts. */
export const TerminalView = forwardRef<TerminalViewApi, Props>(
  function TerminalView(
    {
      settings,
      pipeId,
      onInput,
      onResize,
      onModifiers,
      onFontSize,
      showScrollButton = true,
      watchPrompt,
      visible = true,
      onPromptLine,
      onSearch,
      onTitle,
      onMenu,
      onShortcut,
    },
    ref,
  ) {
    const color = useThemeColor();
    const still = useReduceMotion();
    const confirm = useConfirm();
    const native = useRef<TerminalViewHandle>(null);
    const [atBottom, setAtBottom] = useState(true);
    const batcher = useMemo(
      () => new OutputBatcher((b64) => native.current?.write(b64)),
      [],
    );
    useEffect(() => () => batcher.dispose(), [batcher]);

    useImperativeHandle(
      ref,
      () => ({
        write: (text) => batcher.push(text),
        paste: (text) => native.current?.paste(text),
        scrollToBottom: () => native.current?.scrollToBottom(),
        copySelection: () => native.current?.copySelection(),
        selectAll: () => native.current?.selectAll(),
        focus: () => native.current?.focus(),
        blur: () => native.current?.blur(),
        refit: () => native.current?.refit(),
        sendKey: (name, shift) => native.current?.sendKey(name, shift),
        typeText: (text) => native.current?.typeText(text),
        toggleModifier: (name) => native.current?.toggleModifier(name),
        search: (query, options) => native.current?.search(query, options),
        searchNext: () => native.current?.searchNext(),
        searchPrevious: () => native.current?.searchPrevious(),
        clearSearch: () => native.current?.clearSearch(),
      }),
      [batcher],
    );

    const handleInput = useCallback(
      (b64: string) => onInput(utf8Decode(fromBase64(b64))),
      [onInput],
    );

    const handleLink = useCallback(
      async (url: string) => {
        if (!isOpenableLink(url)) {
          toast.warning(t("terminal.terminalView.onlyWebLinksCanOpen"));
          return;
        }
        if (settings.linkPolicy !== "direct") {
          const ok = await confirm(linkPrompt(url));
          if (!ok) return;
        }
        Linking.openURL(url).catch(() =>
          toast.error(t("terminal.terminalView.couldNotOpenLink")),
        );
      },
      [confirm, settings.linkPolicy],
    );

    const handleClipboard = useCallback(
      async (request: ClipboardRequest) => {
        const ok = await confirm(clipboardPrompt(request));
        native.current?.answerClipboard(request.id, ok);
      },
      [confirm],
    );

    const handleCopy = useCallback((text: string, fromProgram: boolean) => {
      if (!text) {
        toast.error(t("terminal.xterm.xtermTerminalView.couldNotCopy"));
        return;
      }
      toast.success(
        fromProgram
          ? t("terminal.terminalView.copiedFromTheTerminal")
          : t("terminal.terminalView.copied"),
      );
    }, []);

    const fontSizeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const handleFontSize = useCallback(
      (size: number) => {
        if (!onFontSize) return;
        if (fontSizeTimer.current) clearTimeout(fontSizeTimer.current);
        // Save once the pinch settles.
        fontSizeTimer.current = setTimeout(() => onFontSize(size), 400);
      },
      [onFontSize],
    );
    useEffect(
      () => () => {
        if (fontSizeTimer.current) clearTimeout(fontSizeTimer.current);
      },
      [],
    );

    return (
      <Surface color={settings.colors.background} className="flex-1">
        <NativeTerminalView
          ref={native}
          style={{ flex: 1 }}
          pipeId={pipeId}
          fontSize={settings.scaledFontSize}
          fontFamily={systemFontFamily(settings.fontFamily)}
          lineHeight={settings.lineHeight}
          letterSpacing={settings.letterSpacing}
          ligatures={settings.ligatures}
          theme={settings.theme}
          cursor={
            still ? { ...settings.cursor, blink: false } : settings.cursor
          }
          scrollback={settings.scrollback}
          bell={settings.bell}
          optionAsMeta={settings.optionAsMeta}
          doubleTapTab={settings.doubleTapTab}
          accentColor={color("accent")}
          onInput={handleInput}
          onResize={onResize}
          onScrollState={setAtBottom}
          onLink={handleLink}
          onCopy={handleCopy}
          onClipboardRequest={handleClipboard}
          onFontSize={handleFontSize}
          onModifiers={onModifiers}
          watchPrompt={watchPrompt}
          surfaceVisible={visible}
          onPromptLine={onPromptLine}
          onSearch={onSearch}
          onTitle={onTitle}
          onMenu={onMenu}
          onShortcut={onShortcut}
        />
        {showScrollButton && !atBottom ? (
          <FloatBox
            className="absolute bottom-4 right-4"
            style={{ zIndex: 20 }}
          >
            <IconButton
              icon={ChevronDownIcon}
              label={t("terminal.terminalView.scrollToBottom")}
              focusable={false}
              onPress={() => {
                setAtBottom(true);
                native.current?.scrollToBottom();
              }}
            />
          </FloatBox>
        ) : null}
      </Surface>
    );
  },
);
