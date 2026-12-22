// The parts both remote desktop views share: the tool row with the keys, the
// settings sheet and the sign-in sheet.
import React, { useState } from "react";
import { Keyboard, StyleSheet, View } from "react-native";
import {
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronUpIcon,
  CommandPaletteIcon,
  GearIcon,
  XIcon,
  type IconComponent,
} from "@/ui/icons";
import { LINE_WIDTH } from "@/constants/tokens";
import {
  Button,
  Cover,
  EmptyState,
  FormRow,
  IconButton,
  Input,
  KeyCap,
  LoadingState,
  PasswordInput,
  Segmented,
  SettingRow,
  Sheet,
  SheetBody,
  ToolDivider,
  ToolRow,
} from "@/ui";
import type { RdpCredentials } from "./rdp-login";
import { t } from "@/i18n";

/** Out of sight, but it can hold the focus that opens the keyboard. */
export const hiddenInput = StyleSheet.create({
  input: {
    position: "absolute",
    width: LINE_WIDTH,
    height: LINE_WIDTH,
    opacity: 0,
    color: "transparent",
  },
}).input;

export type MouseMode = "touch" | "trackpad";

export interface Modifiers {
  ctrl: boolean;
  alt: boolean;
  shift: boolean;
  win: boolean;
}

export const NO_MODIFIERS: Modifiers = {
  ctrl: false,
  alt: false,
  shift: false,
  win: false,
};

const MODIFIER_SYMS: [keyof Modifiers, number][] = [
  ["ctrl", 0xffe3],
  ["alt", 0xffe9],
  ["shift", 0xffe1],
  ["win", 0xffeb],
];

/** The keysyms to press, in order, for a key with the held modifiers. */
export function withModifiers(keysym: number, mods: Modifiers): number[] {
  return [...MODIFIER_SYMS.filter(([k]) => mods[k]).map(([, s]) => s), keysym];
}

export const CTRL_ALT_DEL = [0xffe3, 0xffe9, 0xffff];

const F_KEYS = Array.from({ length: 12 }, (_, i) => 0xffbe + i);

/** What covers the desktop while it connects or when it is gone. */
export function RemoteCover({
  busy,
  title,
  detail,
  children,
}: {
  busy?: boolean;
  title: string;
  detail?: string | null;
  /** The buttons that bring it back. */
  children?: React.ReactNode;
}) {
  return (
    <Cover>
      {busy ? (
        <LoadingState label={detail ? `${title} | ${detail}` : title} />
      ) : (
        <EmptyState
          title={title}
          hint={detail ?? undefined}
          action={<View className="gap-2">{children}</View>}
        />
      )}
    </Cover>
  );
}

const MODIFIER_KEYS = ["ctrl", "alt", "shift", "win"] as const;

/**
 * The row of keys above the desktop: the keyboard toggle, sticky modifiers,
 * Esc, Tab, arrows, navigation keys, Ctrl+Alt+Del, Win, F keys and settings.
 * `send` gets the keysyms to press in order, modifiers first.
 */
export function RemoteKeyStrip({
  keyboardOpen,
  onKeyboard,
  send,
  onSettings,
  children,
}: {
  keyboardOpen: boolean;
  onKeyboard: () => void;
  send: (keysyms: number[]) => void;
  onSettings: () => void;
  /** Extra keys after the modifiers, like held mouse buttons. */
  children?: React.ReactNode;
}) {
  const [mods, setMods] = useState<Modifiers>(NO_MODIFIERS);
  const [showF, setShowF] = useState(false);
  const press = (k: number) => {
    send(withModifiers(k, mods));
    setMods(NO_MODIFIERS);
  };
  const toggle = (k: keyof Modifiers) => setMods((m) => ({ ...m, [k]: !m[k] }));
  const key = (label: string, k: number) => (
    <KeyCap key={label} label={label} onPress={() => press(k)} />
  );
  const arrow = (icon: IconComponent, k: number, spoken: string) => (
    <KeyCap icon={icon} spoken={spoken} onPress={() => press(k)} />
  );

  return (
    <View className="absolute inset-x-0 top-0" testID="remote-tools">
      <ToolRow
        start={
          <IconButton
            icon={keyboardOpen ? XIcon : CommandPaletteIcon}
            label={
              keyboardOpen
                ? t("remoteDesktop.remoteChrome.hideKeyboard")
                : t("remoteDesktop.remoteChrome.keyboard")
            }
            active={keyboardOpen}
            onPress={keyboardOpen ? () => Keyboard.dismiss() : onKeyboard}
          />
        }
        end={
          <IconButton
            icon={GearIcon}
            label={t("remoteDesktop.remoteChrome.settings")}
            onPress={onSettings}
          />
        }
      >
        <View className="flex-row items-center gap-1">
          {MODIFIER_KEYS.map((k) => (
            <KeyCap
              key={k}
              active={mods[k]}
              onPress={() => toggle(k)}
              label={t(`remoteDesktop.remoteChrome.${k}`)}
            />
          ))}
          {children}
          <ToolDivider />
          {key(t("remoteDesktop.remoteChrome.esc"), 0xff1b)}
          {key(t("remoteDesktop.remoteChrome.tab"), 0xff09)}
          <ToolDivider />
          {arrow(
            ChevronLeftIcon,
            0xff51,
            t("remoteDesktop.remoteChrome.leftArrow"),
          )}
          {arrow(
            ChevronUpIcon,
            0xff52,
            t("remoteDesktop.remoteChrome.upArrow"),
          )}
          {arrow(
            ChevronDownIcon,
            0xff54,
            t("remoteDesktop.remoteChrome.downArrow"),
          )}
          {arrow(
            ChevronRightIcon,
            0xff53,
            t("remoteDesktop.remoteChrome.rightArrow"),
          )}
          <ToolDivider />
          {key(t("remoteDesktop.remoteChrome.home"), 0xff50)}
          {key(t("remoteDesktop.remoteChrome.end"), 0xff57)}
          {key(t("remoteDesktop.remoteChrome.pgUp"), 0xff55)}
          {key(t("remoteDesktop.remoteChrome.pgDn"), 0xff56)}
          {key(t("remoteDesktop.remoteChrome.bksp"), 0xff08)}
          {key(t("remoteDesktop.remoteChrome.del"), 0xffff)}
          {key(t("remoteDesktop.remoteChrome.enter"), 0xff0d)}
          <ToolDivider />
          <KeyCap
            label={t("remoteDesktop.remoteChrome.cad")}
            spoken={t("remoteDesktop.remoteChrome.ctrlAltDel")}
            onPress={() => send(CTRL_ALT_DEL)}
          />
          <KeyCap
            label={t("remoteDesktop.remoteChrome.win")}
            spoken={t("remoteDesktop.remoteChrome.pressWin")}
            onPress={() => send([0xffeb])}
          />
          <ToolDivider />
          <KeyCap
            label={t("remoteDesktop.remoteChrome.fn")}
            active={showF}
            onPress={() => setShowF((v) => !v)}
          />
          {showF ? F_KEYS.map((ks, i) => key(`F${i + 1}`, ks)) : null}
        </View>
      </ToolRow>
    </View>
  );
}

/** Mouse mode and zoom, plus any extra rows a view adds. */
export function RemoteSettingsSheet({
  visible,
  onClose,
  mouseMode,
  onMouseMode,
  zoom,
  onResetZoom,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  mouseMode: MouseMode;
  onMouseMode: (m: MouseMode) => void;
  zoom: number;
  onResetZoom: () => void;
  children?: React.ReactNode;
}) {
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={t("remoteDesktop.remoteChrome.remoteSettings")}
    >
      <SheetBody>
        <FormRow
          stacked
          label={t("remoteDesktop.remoteChrome.mouseMode")}
          hint={
            mouseMode === "touch"
              ? t("remoteDesktop.remoteChrome.tapWhereYouWantTo")
              : t("remoteDesktop.remoteChrome.dragToMoveThePointer")
          }
        >
          <Segmented<MouseMode>
            options={[
              {
                value: "touch",
                label: t("remoteDesktop.remoteChrome.touch"),
              },
              {
                value: "trackpad",
                label: t("remoteDesktop.remoteChrome.trackpad"),
              },
            ]}
            value={mouseMode}
            onChange={onMouseMode}
          />
        </FormRow>
        <SettingRow
          last
          label={t("remoteDesktop.remoteChrome.zoom", {
            value: zoom.toFixed(1),
          })}
          description={t("remoteDesktop.remoteChrome.pinchToZoom")}
        >
          <Button variant="normal" size="sm" onPress={onResetZoom}>
            {t("remoteDesktop.remoteChrome.reset")}
          </Button>
        </SettingRow>
        {children}
      </SheetBody>
    </Sheet>
  );
}

/** Asks for a login that is used once and never saved. */
export function RdpSignInSheet({
  visible,
  title = t("remoteDesktop.remoteChrome.rdpSignIn"),
  showDomain = true,
  description,
  initialUsername,
  initialDomain,
  onCancel,
  onConnect,
}: {
  visible: boolean;
  title?: string;
  /** VNC has no domain. */
  showDomain?: boolean;
  description: string;
  initialUsername: string;
  initialDomain: string;
  onCancel: () => void;
  onConnect: (credentials: RdpCredentials) => void;
}) {
  const [username, setUsername] = useState(initialUsername);
  const [password, setPassword] = useState("");
  const [domain, setDomain] = useState(initialDomain);
  const [shownFor, setShownFor] = useState(false);
  // Start fresh each time it opens.
  if (visible !== shownFor) {
    setShownFor(visible);
    if (visible) {
      setUsername(initialUsername);
      setDomain(initialDomain);
      setPassword("");
    }
  }
  return (
    <Sheet
      scroll
      visible={visible}
      onClose={onCancel}
      title={title}
      description={description}
      footer={
        <View className="flex-row gap-2">
          <Button variant="normal" className="flex-1" onPress={onCancel}>
            {t("remoteDesktop.remoteChrome.cancel")}
          </Button>
          <Button
            className="flex-1"
            disabled={showDomain && !username.trim()}
            onPress={() => {
              const credentials = {
                username: username.trim(),
                password,
                domain,
              };
              setPassword("");
              Keyboard.dismiss();
              onConnect(credentials);
            }}
          >
            {t("remoteDesktop.remoteChrome.connect")}
          </Button>
        </View>
      }
    >
      <SheetBody>
        <FormRow stacked label={t("remoteDesktop.remoteChrome.username")}>
          <Input
            accessibilityLabel={t("remoteDesktop.remoteChrome.username")}
            value={username}
            onChangeText={setUsername}
            autoCapitalize="none"
            autoCorrect={false}
          />
        </FormRow>
        {showDomain ? (
          <FormRow
            stacked
            label={t("remoteDesktop.remoteChrome.domainOptional")}
          >
            <Input
              accessibilityLabel={t("remoteDesktop.remoteChrome.domain")}
              value={domain}
              onChangeText={setDomain}
              autoCapitalize="none"
              autoCorrect={false}
            />
          </FormRow>
        ) : null}
        <FormRow stacked label={t("remoteDesktop.remoteChrome.password")}>
          <PasswordInput
            accessibilityLabel={t("remoteDesktop.remoteChrome.password")}
            value={password}
            onChangeText={setPassword}
          />
        </FormRow>
      </SheetBody>
    </Sheet>
  );
}
