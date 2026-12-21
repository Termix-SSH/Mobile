// The parts both remote desktop views share: the key strip, the settings
// sheet and the RDP sign-in sheet.
import React, { useMemo, useState } from "react";
import {
  Keyboard,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import {
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronUpIcon,
  CommandPaletteIcon,
  GearIcon,
  XIcon,
} from "@/ui/icons";
import { useThemeColor } from "@/contexts/ThemeContext";
import { Button, Input, Sheet, SheetBody, Tabs } from "@/ui";
import type { RdpCredentials } from "./rdp-login";
import { t } from "@/i18n";

export const KEY_STRIP_HEIGHT = 44;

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

export function useRemoteColors() {
  const color = useThemeColor();
  return {
    bg: color("background") ?? "rgb(12,13,11)",
    card: color("card") ?? "rgb(24,25,23)",
    border: color("border") ?? "rgb(50,50,50)",
    fg: color("foreground") ?? "rgb(250,250,250)",
    muted: color("muted-foreground") ?? "rgb(164,164,164)",
    accent: color("accent-brand"),
  };
}

function useStripStyles() {
  const c = useRemoteColors();
  const styles = useMemo(
    () =>
      StyleSheet.create({
        keyStrip: {
          position: "absolute",
          left: 0,
          right: 0,
          height: KEY_STRIP_HEIGHT,
          backgroundColor: c.bg,
          borderTopWidth: StyleSheet.hairlineWidth,
          borderTopColor: c.border,
          flexDirection: "row",
          alignItems: "center",
          paddingHorizontal: 4,
        },
        scrollContent: {
          flexDirection: "row",
          alignItems: "center",
          gap: 4,
          paddingHorizontal: 4,
        },
        key: {
          height: 34,
          paddingHorizontal: 9,
          borderRadius: 0,
          borderWidth: 1,
          borderColor: c.border,
          backgroundColor: c.card,
          alignItems: "center",
          justifyContent: "center",
          flexDirection: "row",
          gap: 4,
        },
        keyText: { color: c.fg, fontSize: 12, fontWeight: "600" },
        divider: {
          width: 1,
          height: 22,
          backgroundColor: c.border,
          marginHorizontal: 2,
        },
        iconKey: {
          width: 36,
          height: 34,
          borderRadius: 0,
          borderWidth: 1,
          borderColor: c.border,
          backgroundColor: c.card,
          alignItems: "center",
          justifyContent: "center",
        },
      }),
    [c.bg, c.border, c.card, c.fg],
  );
  return { styles, c };
}

/** A strip key that can light up while it is held or on. */
export function StripKey({
  label,
  onPress,
  active,
}: {
  label: string;
  onPress: () => void;
  active?: boolean;
}) {
  const { styles, c } = useStripStyles();
  return (
    <TouchableOpacity
      style={[
        styles.key,
        active && { borderColor: c.accent, backgroundColor: c.accent },
      ]}
      onPress={onPress}
    >
      <Text style={[styles.keyText, active && { color: "#fff" }]}>{label}</Text>
    </TouchableOpacity>
  );
}

export function StripDivider() {
  const { styles } = useStripStyles();
  return <View style={styles.divider} />;
}

/**
 * The always visible key strip: sticky modifiers, keyboard toggle, Esc, Tab,
 * arrows, navigation keys, Ctrl+Alt+Del, Win, F keys and settings. `send`
 * gets the keysyms to press in order, modifiers first.
 */
export function RemoteKeyStrip({
  bottom,
  keyboardOpen,
  onKeyboard,
  send,
  onSettings,
  children,
}: {
  bottom: number;
  keyboardOpen: boolean;
  onKeyboard: () => void;
  send: (keysyms: number[]) => void;
  onSettings: () => void;
  /** Extra keys after the modifiers, like held mouse buttons. */
  children?: React.ReactNode;
}) {
  const { styles, c } = useStripStyles();
  const [mods, setMods] = useState<Modifiers>(NO_MODIFIERS);
  const [showF, setShowF] = useState(false);
  const press = (k: number) => {
    send(withModifiers(k, mods));
    setMods(NO_MODIFIERS);
  };
  const toggle = (k: keyof Modifiers) => setMods((m) => ({ ...m, [k]: !m[k] }));
  const icon = (Icon: typeof ChevronLeftIcon, k: number, label: string) => (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={label}
      style={styles.iconKey}
      onPress={() => press(k)}
    >
      <Icon size={14} color={c.fg} />
    </TouchableOpacity>
  );

  return (
    <View style={[styles.keyStrip, { bottom }]}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="always"
        contentContainerStyle={styles.scrollContent}
      >
        {(["ctrl", "alt", "shift", "win"] as const).map((k) => (
          <StripKey
            key={k}
            active={mods[k]}
            onPress={() => toggle(k)}
            label={
              k === "ctrl"
                ? t("remoteDesktop.remoteChrome.ctrl")
                : k === "alt"
                  ? t("remoteDesktop.remoteChrome.alt")
                  : k === "shift"
                    ? t("remoteDesktop.remoteChrome.shift")
                    : t("remoteDesktop.remoteChrome.win")
            }
          />
        ))}
        {children}
        <StripDivider />
        {keyboardOpen ? (
          <TouchableOpacity
            style={[
              styles.key,
              { borderColor: c.accent, backgroundColor: c.accent },
            ]}
            onPress={() => Keyboard.dismiss()}
          >
            <XIcon size={13} color="#fff" />
            <Text style={[styles.keyText, { color: "#fff" }]}>
              {t("remoteDesktop.remoteChrome.done")}
            </Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={t("remoteDesktop.remoteChrome.keyboard")}
            style={styles.iconKey}
            onPress={onKeyboard}
          >
            <CommandPaletteIcon size={15} color={c.muted} />
          </TouchableOpacity>
        )}
        <StripDivider />
        <StripKey
          label={t("remoteDesktop.remoteChrome.esc")}
          onPress={() => press(0xff1b)}
        />
        <StripKey
          label={t("remoteDesktop.remoteChrome.tab")}
          onPress={() => press(0xff09)}
        />
        <StripDivider />
        {icon(
          ChevronLeftIcon,
          0xff51,
          t("remoteDesktop.remoteChrome.leftArrow"),
        )}
        {icon(ChevronUpIcon, 0xff52, t("remoteDesktop.remoteChrome.upArrow"))}
        {icon(
          ChevronDownIcon,
          0xff54,
          t("remoteDesktop.remoteChrome.downArrow"),
        )}
        {icon(
          ChevronRightIcon,
          0xff53,
          t("remoteDesktop.remoteChrome.rightArrow"),
        )}
        <StripDivider />
        {[
          { label: t("remoteDesktop.remoteChrome.home"), k: 0xff50 },
          { label: t("remoteDesktop.remoteChrome.end"), k: 0xff57 },
          { label: "PgUp", k: 0xff55 },
          { label: "PgDn", k: 0xff56 },
          { label: t("remoteDesktop.remoteChrome.bksp"), k: 0xff08 },
          { label: t("remoteDesktop.remoteChrome.del"), k: 0xffff },
          { label: t("remoteDesktop.remoteChrome.enter"), k: 0xff0d },
        ].map(({ label, k }) => (
          <StripKey key={label} label={label} onPress={() => press(k)} />
        ))}
        <StripDivider />
        <StripKey label="CAD" onPress={() => send(CTRL_ALT_DEL)} />
        <StripKey
          label={t("remoteDesktop.remoteChrome.win")}
          onPress={() => send([0xffeb])}
        />
        <StripDivider />
        <StripKey
          label={t("remoteDesktop.remoteChrome.fn")}
          active={showF}
          onPress={() => setShowF((v) => !v)}
        />
        {showF &&
          F_KEYS.map((ks, i) => (
            <StripKey key={ks} label={`F${i + 1}`} onPress={() => press(ks)} />
          ))}
        <StripDivider />
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={t("remoteDesktop.remoteChrome.settings")}
          style={styles.iconKey}
          onPress={onSettings}
        >
          <GearIcon size={15} color={c.muted} />
        </TouchableOpacity>
      </ScrollView>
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
  const c = useRemoteColors();
  const styles = useMemo(
    () =>
      StyleSheet.create({
        section: {
          paddingHorizontal: 16,
          paddingVertical: 12,
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: c.border,
          gap: 8,
        },
        label: {
          color: c.muted,
          fontSize: 10,
          fontWeight: "700",
          textTransform: "uppercase",
          letterSpacing: 1,
        },
        desc: { color: c.muted, fontSize: 11, lineHeight: 16 },
        zoomRow: {
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          paddingHorizontal: 16,
          paddingVertical: 12,
        },
        zoomLabel: { color: c.muted, fontSize: 12, flex: 1 },
      }),
    [c.border, c.muted],
  );
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={t("remoteDesktop.remoteChrome.remoteSettings")}
      scroll={false}
    >
      <View style={styles.section}>
        <Text style={styles.label}>
          {t("remoteDesktop.remoteChrome.mouseMode")}
        </Text>
        <Tabs
          options={[
            {
              id: "touch" as MouseMode,
              label: t("remoteDesktop.remoteChrome.touch"),
            },
            {
              id: "trackpad" as MouseMode,
              label: t("remoteDesktop.remoteChrome.trackpad"),
            },
          ]}
          value={mouseMode}
          onChange={onMouseMode}
        />
        <Text style={styles.desc}>
          {mouseMode === "touch"
            ? t("remoteDesktop.remoteChrome.tapWhereYouWantTo")
            : t("remoteDesktop.remoteChrome.dragToMoveThePointer")}
        </Text>
      </View>
      <View style={styles.zoomRow}>
        <Text style={styles.zoomLabel}>
          {t("remoteDesktop.remoteChrome.zoomXPinchAnywhereTo", {
            value: zoom.toFixed(1),
          })}
        </Text>
        <Button variant="muted" size="sm" onPress={onResetZoom}>
          {t("remoteDesktop.remoteChrome.reset")}
        </Button>
      </View>
      {children}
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
  const c = useRemoteColors();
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
        <View className="flex-row justify-end gap-2">
          <Button variant="muted" onPress={onCancel}>
            {t("remoteDesktop.remoteChrome.cancel")}
          </Button>
          <Button
            variant="muted"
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
        <View className="gap-3">
          <Text style={{ color: c.fg }}>
            {t("remoteDesktop.remoteChrome.username")}
          </Text>
          <Input
            accessibilityLabel={t("remoteDesktop.remoteChrome.username")}
            value={username}
            onChangeText={setUsername}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {showDomain ? (
            <>
              <Text style={{ color: c.fg }}>
                {t("remoteDesktop.remoteChrome.domainOptional")}
              </Text>
              <Input
                accessibilityLabel={t("remoteDesktop.remoteChrome.domain")}
                value={domain}
                onChangeText={setDomain}
                autoCapitalize="none"
                autoCorrect={false}
              />
            </>
          ) : null}
          <Text style={{ color: c.fg }}>
            {t("remoteDesktop.remoteChrome.password")}
          </Text>
          <Input
            accessibilityLabel={t("remoteDesktop.remoteChrome.password")}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
          />
        </View>
      </SheetBody>
    </Sheet>
  );
}
