import { useCallback, useState, type RefObject } from "react";
import { Platform } from "react-native";
import Constants from "expo-constants";
import { sessionLifecycle } from "@/core/sessions/lifecycle";
import { formatConnectionLog } from "@/core/sessions/log";
import type {
  HostConnection,
  TerminalHostConfig,
  TransportKind,
} from "@/core/transport";

/** The connection log as text, for the sheet in the tab menu. */
export function useConnectionLogText({
  connRef,
  transportRef,
  hostConfig,
}: {
  connRef: RefObject<HostConnection | null>;
  transportRef: RefObject<TransportKind | null>;
  hostConfig: TerminalHostConfig;
}) {
  const [logText, setLogText] = useState<string | null>(null);
  const openLog = useCallback(() => {
    const c = connRef.current;
    if (!c) return;
    const net = sessionLifecycle.network;
    setLogText(
      formatConnectionLog(c.getSnapshot().log, {
        appVersion: Constants.expoConfig?.version ?? "",
        platform: `${Platform.OS} ${Platform.Version}`,
        hostName: hostConfig.name || "host",
        transport: transportRef.current,
        state: c.state.status,
        network: net
          ? `${net.connected ? net.type : "offline"}${net.vpn ? " with VPN" : ""}`
          : null,
        lowPower: sessionLifecycle.isLowPower,
        redact: [
          { text: hostConfig.ip, as: "<address>" },
          { text: hostConfig.username, as: "<user>" },
        ],
      }),
    );
  }, [hostConfig.name, hostConfig.ip, hostConfig.username]);

  return { logText, setLogText, openLog };
}
