import type { AccountClient } from "@/core/api/AccountClient";
import { sshLogger } from "@/core/log/logger";
import { fromRelayMessage } from "../errors";
import { BROWSER_SIGN_IN_TITLES } from "../local/auth-support";
import type {
  AgentSignAnswer,
  AgentSignQuestion,
  HostKeyData,
  RelayTmuxSession,
  ShellChannel,
  ShellOptions,
  TerminalHostConfig,
} from "../types";
import { t } from "@/i18n";

/** Socket URL without the query, which can carry the token on old servers. */
function socketPath(url: string): string {
  return url.split("?")[0];
}

/** A question whose purpose can't be read is still asked, as unknown. */
function readAgentQuestion(data: any): AgentSignQuestion | null {
  if (typeof data?.id !== "string" || typeof data.fingerprint !== "string") {
    return null;
  }
  const from = data.purpose;
  let purpose: AgentSignQuestion["purpose"] = { kind: "unknown" };
  if (from?.kind === "login" && typeof from.username === "string") {
    purpose = {
      kind: "login",
      username: from.username,
      hostKey: typeof from.hostKey === "string" ? from.hostKey : undefined,
    };
  } else if (from?.kind === "data" && typeof from.namespace === "string") {
    purpose = { kind: "data", namespace: from.namespace };
  }
  return {
    id: data.id,
    seconds: Number(data.seconds) || 60,
    fingerprint: data.fingerprint,
    keyName: typeof data.keyName === "string" ? data.keyName : null,
    purpose,
  };
}

function readTmuxSessions(sessions: unknown): RelayTmuxSession[] {
  return (Array.isArray(sessions) ? sessions : [])
    .filter((s) => typeof s?.name === "string")
    .map((s) => ({
      name: s.name,
      windows: Number(s.windows) || undefined,
      attachedClients: Number(s.attachedClients) || 0,
      lastActivity: Number(s.lastActivity) || 0,
    }));
}

/** The server sends login failures as plain text. */
function isAuthenticationError(message: string): boolean {
  return /password|authentication|invalid|incorrect|denied/i.test(message);
}

const TAKEN_OVER = t("transport.relay.relayShell.thisSessionWasOpenedOn");

/** Shell over the linked server's terminal socket. */
export interface RelayShellConfig extends ShellOptions {
  /** Account the terminal session belongs to. */
  client: Pick<
    AccountClient,
    "serverUrl" | "token" | "terminalWebSocketUrl" | "openSocket"
  >;
  /** Swaps the phone's host id for the server's before connecting. */
  prepareHostConfig?: (
    config: TerminalHostConfig,
  ) => Promise<TerminalHostConfig>;
}

const SIGN_IN_TITLES = BROWSER_SIGN_IN_TITLES;
const SIGN_IN_IDS = Object.keys(SIGN_IN_TITLES);

// Clears the screen and scrollback before a server replays a session.
const CLEAR_FOR_REPLAY = "\x1b[2J\x1b[3J\x1b[H";

const PING_MS = 25000;
const LOW_POWER_PING_MS = 60000;

/**
 * Shell over the linked server's terminal socket. A socket that drops after
 * the shell was up is reported once through `onDropped`; the connection
 * reconnects with a new RelayShell that attaches to the same server session.
 */
export class RelayShell implements ShellChannel {
  private config: RelayShellConfig;
  private ws: WebSocket | null = null;
  private connectionTimeout: ReturnType<typeof setTimeout> | null = null;
  private pingInterval: ReturnType<typeof setInterval> | null = null;
  private pingMs = PING_MS;
  /** The next close is final: it is a failure, not a drop to come back from. */
  private closeIsFinal = false;
  private hasNotifiedFailure = false;
  private isAppInBackground = false;
  private everConnected = false;
  private dropped = false;
  private probes: ((ok: boolean) => void)[] = [];
  private cwdWaiters: ((path: string | null) => void)[] = [];
  private destroyed = false;
  private cols = 80;
  private rows = 24;
  private wsUrl: string | null = null;
  private wsProtocols: string[] = [];
  private serverSessionId: string | null = null;
  private pendingReattach = false;
  private replayed = false;
  // The last error the server sent, so a close after it says why.
  private lastServerError: string | null = null;
  private signInId: string | null = null;

  constructor(config: RelayShellConfig) {
    this.config = config;
    // Seed the backend session id when reviving a backgrounded/cross-device tab.
    if (config.initialSessionId) {
      this.serverSessionId = config.initialSessionId;
    }
  }

  private setServerSessionId(id: string | null) {
    if (this.serverSessionId === id) return;
    this.serverSessionId = id;
    this.config.onSessionIdChange?.(id);
  }

  async connect(cols: number, rows: number): Promise<void> {
    if (this.destroyed) return;

    this.cols = cols;
    this.rows = rows;

    const { client } = this.config;
    const serverUrl = client.serverUrl;
    if (!serverUrl) {
      this.notifyFailureOnce(
        t("transport.relay.relayShell.noServerUrlFoundLink"),
      );
      return;
    }

    const jwtToken = client.token();
    if (!jwtToken || jwtToken.trim() === "") {
      this.notifyFailureOnce(
        t("transport.relay.relayShell.signedOutOfThisServer"),
      );
      return;
    }

    this.wsUrl = client.terminalWebSocketUrl(jwtToken);
    this.wsProtocols = [`termix.jwt.${jwtToken}`];
    if (this.config.prepareHostConfig) {
      this.config.hostConfig = await this.config
        .prepareHostConfig(this.config.hostConfig)
        .catch(() => this.config.hostConfig);
      if (this.destroyed) return;
    }

    this.connectWebSocket();
  }

  destroy(): void {
    this.destroyed = true;
    this.settleProbes(false);
    this.settleCwd(null);
    if (this.signInId) this.sendSignIn(this.signInId, "cancel");
    this.signInId = null;
    this.send({ type: "disconnect" });
    this.serverSessionId = null;
    this.clearAllTimers();
    if (this.ws) {
      try {
        this.ws.onopen = null;
        this.ws.onmessage = null;
        this.ws.onclose = null;
        this.ws.onerror = null;
        if (
          this.ws.readyState === WebSocket.OPEN ||
          this.ws.readyState === WebSocket.CONNECTING
        ) {
          this.ws.close(1000, "Component unmounted");
        }
      } catch {
        // Closing a dead socket may throw.
      }
      this.ws = null;
    }
  }

  /** Sends when the socket is open. What can't go out now is dropped. */
  private send(message: object): void {
    if (this.ws?.readyState !== WebSocket.OPEN) return;
    try {
      this.ws.send(JSON.stringify(message));
    } catch {
      // Closed under us: onclose reports it.
    }
  }

  sendInput(data: string): void {
    this.send({ type: "input", data });
  }

  attachTmux(sessionName: string): void {
    this.send({ type: "tmux_attach", data: { sessionName } });
  }

  sendResize(cols: number, rows: number): void {
    this.cols = cols;
    this.rows = rows;
    this.send({ type: "resize", data: { cols, rows } });
  }

  sendTotpResponse(code: string, isPassword: boolean): void {
    this.send({
      type: isPassword ? "password_response" : "totp_response",
      data: { code },
    });
  }

  sendHostKeyResponse(action: "accept" | "reject"): void {
    this.send({ type: "host_key_verification_response", data: { action } });
  }

  /** The server only asks about a forwarded key when the app says it can. */
  private canAsk(): { agentPrompts?: true } {
    return this.config.onAgentSignRequest ? { agentPrompts: true } : {};
  }

  sendAgentAnswer(id: string, answer: AgentSignAnswer): void {
    this.send({ type: "agent_sign_answer", data: { id, answer } });
  }

  sendReconnectWithCredentials(
    credentials: { password?: string; sshKey?: string; keyPassword?: string },
    cols: number,
    rows: number,
  ): void {
    this.cols = cols;
    this.rows = rows;
    const updatedHostConfig: TerminalHostConfig = {
      ...this.config.hostConfig,
      password: credentials.password,
      key: credentials.sshKey,
      keyPassword: credentials.keyPassword,
      authType: (credentials.password ? "password" : "key") as
        "password" | "key",
    };

    this.config.hostConfig = updatedHostConfig;
    this.closeIsFinal = false;
    this.hasNotifiedFailure = false;

    if (this.ws?.readyState === WebSocket.OPEN) {
      this.send({
        type: "reconnect_with_credentials",
        data: {
          password: credentials.password,
          sshKey: credentials.sshKey,
          keyPassword: credentials.keyPassword,
          hostConfig: updatedHostConfig,
          cols,
          rows,
        },
      });
      return;
    }

    // Clear any pending connection timeout before starting a new connect to
    // prevent the old timer from closing the newly-created socket.
    this.clearAllTimers();
    this.connectWebSocket();
  }

  // Which sign-in handler asked for the browser round. 2.9 names it per
  // handler, older servers only had warpgate.
  private browserSignInId = "warpgate";

  private sendSignIn(id: string, suffix: string, extra: object = {}): void {
    this.send({
      type: `${id}_${suffix}`,
      data: { hostId: this.config.hostConfig.id, ...extra },
    });
  }

  // The server runs these sign-ins. The app starts one, shows the browser
  // page and tells the server when the page is done.
  private handleSignIn(msg: Record<string, any>): boolean {
    const type = msg.type;
    if (typeof type !== "string") return false;
    const id = SIGN_IN_IDS.find((i) => type.startsWith(`${i}_`));
    if (!id) return false;
    const event = type.slice(id.length + 1);
    const title = SIGN_IN_TITLES[id];
    const fail = (fallback: string) => {
      this.clearConnectionTimeout();
      this.signInId = null;
      this.closeIsFinal = true;
      this.notifyFailureOnce(
        (msg.error as string) || (msg.message as string) || fallback,
      );
    };

    switch (event) {
      case "auth_required":
        if (msg.url) return false;
        this.clearConnectionTimeout();
        this.signInId = id;
        this.sendSignIn(id, "start_auth");
        return true;
      case "status":
      case "auth_url":
        if (!msg.url) return true;
        this.clearConnectionTimeout();
        this.signInId = id;
        this.config.onBrowserCheckRequired?.(
          msg.url as string,
          t("transport.relay.relayShell.signInWithInYour", { title }),
          t("transport.relay.relayShell.signIn", { title }),
        );
        return true;
      case "completed":
        this.clearConnectionTimeout();
        this.config.onBrowserCheckCompleted?.();
        this.sendSignIn(id, "auth_completed", {
          cols: this.cols,
          rows: this.rows,
          hostConfig: this.config.hostConfig,
        });
        this.signInId = null;
        return true;
      case "error":
        fail(t("transport.relay.relayShell.signInFailed", { title }));
        return true;
      case "config_error":
        fail(t("transport.relay.relayShell.isNotSetUpOn", { title }));
        return true;
      case "timeout":
        fail(t("transport.relay.relayShell.signInTimedOut", { title }));
        return true;
    }
    return false;
  }

  sendWarpgateContinue(): void {
    this.send({ type: `${this.browserSignInId}_auth_continue`, data: {} });
  }

  sendPassphraseResponse(passphrase: string): void {
    this.send({
      type: "reconnect_with_credentials",
      data: {
        keyPassword: passphrase,
        hostConfig: { ...this.config.hostConfig, keyPassword: passphrase },
        cols: this.cols,
        rows: this.rows,
      },
    });
  }

  // The OS answers the server's socket pings, so our own pings can rest.
  notifyBackgrounded(): void {
    this.isAppInBackground = true;
    this.stopPingInterval();
  }

  notifyForegrounded(): void {
    const wasInBackground = this.isAppInBackground;
    this.isAppInBackground = false;
    if (!wasInBackground || this.destroyed) return;

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.startPingInterval();
      return;
    }
    if (this.everConnected) {
      this.drop(t("transport.relay.relayShell.theSocketClosedWhileThe"));
    }
  }

  /** Sends a ping and waits for the server to say anything back. */
  probe(timeoutMs: number): Promise<boolean> {
    const ws = this.ws;
    if (!ws || ws.readyState !== WebSocket.OPEN || this.destroyed) {
      return Promise.resolve(false);
    }
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.probes = this.probes.filter((p) => p !== done);
        resolve(false);
      }, timeoutMs);
      const done = (ok: boolean) => {
        clearTimeout(timer);
        resolve(ok);
      };
      this.probes.push(done);
      try {
        ws.send(JSON.stringify({ type: "ping" }));
      } catch {
        this.settleProbes(false);
      }
    });
  }

  /** Asks the server for the shell's working directory. Null after `timeoutMs`. */
  getCwd(timeoutMs = 4000): Promise<string | null> {
    const ws = this.ws;
    if (!ws || ws.readyState !== WebSocket.OPEN || this.destroyed) {
      return Promise.resolve(null);
    }
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.cwdWaiters = this.cwdWaiters.filter((w) => w !== done);
        resolve(null);
      }, timeoutMs);
      const done = (path: string | null) => {
        clearTimeout(timer);
        resolve(path);
      };
      this.cwdWaiters.push(done);
      try {
        ws.send(JSON.stringify({ type: "get_cwd" }));
      } catch {
        this.settleCwd(null);
      }
    });
  }

  private settleCwd(path: string | null) {
    const waiting = this.cwdWaiters;
    this.cwdWaiters = [];
    waiting.forEach((w) => w(path));
  }

  private settleProbes(ok: boolean) {
    const waiting = this.probes;
    this.probes = [];
    waiting.forEach((p) => p(ok));
  }

  setLowPower(on: boolean): void {
    const next = on ? LOW_POWER_PING_MS : PING_MS;
    if (next === this.pingMs) return;
    this.pingMs = next;
    if (this.pingInterval) this.startPingInterval();
  }

  private drop(reason: string, kind: "network" | "server" = "network") {
    if (this.dropped || this.destroyed) return;
    this.dropped = true;
    this.clearAllTimers();
    this.settleProbes(false);
    this.config.onDropped?.({ kind, reason });
  }

  private connectWebSocket(): void {
    if (this.destroyed) return;

    if (!this.wsUrl) {
      this.notifyFailureOnce(
        t("transport.relay.relayShell.noWebsocketUrlAvailableServer"),
      );
      return;
    }

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      return;
    }

    if (this.ws) {
      try {
        this.ws.onopen = null;
        this.ws.onclose = null;
        this.ws.onerror = null;
        this.ws.onmessage = null;
        if (
          this.ws.readyState === WebSocket.CONNECTING ||
          this.ws.readyState === WebSocket.OPEN
        ) {
          this.ws.close();
        }
      } catch {
        // Closing a dead socket may throw.
      }
    }

    this.config.onStateChange("connecting", { retryCount: 0 });

    sshLogger.info(`Opening terminal socket ${socketPath(this.wsUrl)}`);
    const ws = this.config.client.openSocket(
      this.wsUrl,
      this.wsProtocols,
    ) as WebSocket;
    this.ws = ws;

    this.connectionTimeout = setTimeout(() => {
      if (ws.readyState === WebSocket.CONNECTING) {
        try {
          ws.onclose = null;
          ws.close();
        } catch {
          // Closing a dead socket may throw.
        }
        this.notifyFailureOnce(
          t("transport.relay.relayShell.connectionTimeoutServerNotResponding"),
        );
      }
    }, 10000);

    ws.onopen = () => {
      this.clearConnectionTimeout();
      this.hasNotifiedFailure = false;

      if (this.serverSessionId) {
        this.pendingReattach = true;
        this.replayed = false;
        // The server replays the screen before "connected", so clear first.
        this.config.onData(CLEAR_FOR_REPLAY);
        this.send({
          type: "attachSession",
          data: {
            sessionId: this.serverSessionId,
            cols: this.cols,
            rows: this.rows,
            tabInstanceId: this.config.tabInstanceId,
            ...this.canAsk(),
          },
        });
      } else {
        this.sendConnect();
      }

      this.startPingInterval();
    };

    ws.onmessage = (event: MessageEvent) => {
      if (this.destroyed) return;
      // Anything from the server answers a probe.
      if (this.probes.length) this.settleProbes(true);
      try {
        const msg = JSON.parse(event.data as string);
        if (typeof msg?.type === "string") this.handleMessage(msg);
      } catch (error) {
        // An unknown frame is dropped, never printed to the terminal.
        sshLogger.warn(
          `Terminal message dropped: ${error instanceof Error ? error.name : "error"}`,
        );
      }
    };

    ws.onclose = (event: CloseEvent) => {
      sshLogger.info(
        `Terminal socket closed (${event.code}${event.reason ? `, ${event.reason}` : ""})`,
      );
      this.clearAllTimers();
      if (this.destroyed) return;

      if (this.closeIsFinal) {
        this.notifyFailureOnce(
          this.lastServerError ??
            t("transport.relay.relayShell.connectionClosed"),
        );
        return;
      }

      // Before the shell was up it's a failed connect, after it a drop.
      if (!this.everConnected) {
        this.notifyFailureOnce(
          this.lastServerError ??
            t("transport.relay.relayShell.connectionClosed2", {
              code: event.code,
            }),
        );
        return;
      }
      const goingAway = event.code === 1000 || event.code === 1001;
      this.drop(
        this.lastServerError ??
          (goingAway
            ? t("transport.relay.relayShell.theServerClosedTheConnection")
            : t("transport.relay.relayShell.theSocketClosed", {
                code: event.code,
              })),
        goingAway ? "server" : "network",
      );
    };

    ws.onerror = (event: Event) => {
      const message = (event as Event & { message?: string }).message;
      sshLogger.warn(`Terminal socket error${message ? `: ${message}` : ""}`);
      this.clearConnectionTimeout();
    };
  }

  private sendConnect(): void {
    this.send({
      type: "connectToHost",
      data: {
        cols: this.cols,
        rows: this.rows,
        hostConfig: this.config.hostConfig,
        tabInstanceId: this.config.tabInstanceId,
        ...this.canAsk(),
      },
    });
  }

  private handleMessage(msg: Record<string, any> & { type: string }): void {
    const { config } = this;
    const hostName = config.hostConfig.name;
    switch (msg.type) {
      case "data":
        if (this.pendingReattach) this.replayed = true;
        config.onData(msg.data as string);
        config.onStateChange("dataReceived", { hostName });
        return;
      case "resized":
      case "pong":
        return;
      case "connected":
        this.onShellReady();
        return;
      case "error":
        this.onServerError(
          (msg.message as string) ||
            t("transport.relay.relayShell.unknownError"),
        );
        return;

      case "totp_required":
        config.onTotpRequired(
          (msg.prompt as string) ||
            t("transport.relay.relayShell.verificationCode"),
          false,
        );
        return;
      case "totp_retry":
        config.onTotpRequired(
          t("transport.relay.relayShell.invalidCodeTryAgain"),
          false,
        );
        return;
      case "password_required":
        this.closeIsFinal = true;
        config.onTotpRequired((msg.prompt as string) || "Password:", true);
        return;
      case "keyboard_interactive_available":
      case "auth_method_not_available":
        this.closeIsFinal = true;
        config.onAuthDialogNeeded("no_keyboard");
        return;
      case "passphrase_required":
        this.clearConnectionTimeout();
        config.onPassphraseRequired?.();
        return;
      case "host_key_verification_required":
        this.askHostKey(
          "new",
          msg.data as HostKeyData,
          t("transport.relay.relayShell.hostKeyVerificationRequiredBut"),
        );
        return;
      case "host_key_changed":
        this.askHostKey(
          "changed",
          msg.data as HostKeyData,
          t("transport.relay.relayShell.hostKeyChangedButNo"),
        );
        return;

      case "sessionCreated":
      case "sessionAttached":
        this.setServerSessionId(msg.sessionId as string);
        return;
      case "sessionExpired":
        this.setServerSessionId(null);
        this.pendingReattach = false;
        this.sendConnect();
        return;
      case "sessionTakenOver":
        // Keep the session id: Retry takes the session back here.
        this.closeIsFinal = true;
        this.notifyFailureOnce(TAKEN_OVER, true);
        return;
      case "session_ended":
      case "disconnected":
        this.setServerSessionId(null);
        config.onDisconnected(hostName);
        return;

      case "cwd":
        this.cwdWaiters.shift()?.(
          typeof msg.path === "string" && msg.path ? msg.path : null,
        );
        return;
      case "tmux_sessions_available":
        config.onTmuxSessions?.(readTmuxSessions(msg.sessions));
        return;
      case "tmux_unavailable":
        config.onConnectionLog?.({
          level: "warning",
          stage: "tmux",
          message: t("transport.relay.relayShell.tmuxIsNotInstalledOn"),
        });
        return;
      case "agent_sign_request": {
        const question = readAgentQuestion(msg.data);
        if (question) config.onAgentSignRequest?.(question);
        return;
      }
      case "agent_sign_done":
        if (typeof msg.data?.id === "string") {
          config.onAgentSignDone?.(msg.data.id);
        }
        return;
      case "connection_log":
        if (msg.data) {
          config.onConnectionLog?.(
            msg.data as { level?: string; stage?: string; message: string },
          );
        }
        return;
    }
    this.handleLoginMessage(msg);
  }

  /** Logins that name their handler in the type, like warpgate_auth_required. */
  private handleLoginMessage(
    msg: Record<string, any> & { type: string },
  ): void {
    if (msg.type.endsWith("_check_required")) {
      this.clearConnectionTimeout();
      this.config.onBrowserCheckRequired?.(
        (msg.url as string) || "",
        (msg.message as string) || "",
      );
      return;
    }
    if (msg.type.endsWith("_check_completed")) {
      this.config.onBrowserCheckCompleted?.();
      return;
    }
    // OPKSSH, Vault and step-ca.
    if (this.handleSignIn(msg)) return;
    if (!msg.type.endsWith("_auth_required")) return;
    this.clearConnectionTimeout();
    if (msg.url) {
      this.browserSignInId = msg.type.slice(0, -"_auth_required".length);
      this.config.onWarpgateAuthRequired?.(
        msg.url as string,
        (msg.securityKey as string) || "",
      );
      return;
    }
    // A sign in this app doesn't know.
    this.closeIsFinal = true;
    this.notifyFailureOnce(
      (msg.message as string) ||
        t("transport.relay.relayShell.thisHostNeedsASign"),
    );
  }

  private askHostKey(
    scenario: "new" | "changed",
    data: HostKeyData,
    noDialog: string,
  ): void {
    this.clearConnectionTimeout();
    if (this.config.onHostKeyVerificationRequired) {
      this.config.onHostKeyVerificationRequired(scenario, data);
      return;
    }
    this.closeIsFinal = true;
    this.notifyFailureOnce(noDialog);
  }

  private onShellReady(): void {
    const hostName = this.config.hostConfig.name;
    this.lastServerError = null;
    this.everConnected = true;
    // A password was asked for and taken, so a close is a drop again.
    this.closeIsFinal = false;
    const isReattach = this.pendingReattach;
    this.pendingReattach = false;
    this.config.onStateChange("connected", {
      hostName,
      fromBackground: false,
      isReattach,
    });
    // The replay came before "connected", so count it as shown data.
    if (isReattach && this.replayed) {
      this.replayed = false;
      this.config.onStateChange("dataReceived", { hostName });
    }
    if (!isReattach) this.config.onPostConnectionSetup();
  }

  private onServerError(message: string): void {
    const isLogin = isAuthenticationError(message);
    if (isLogin && this.config.hostConfig.authType === "none") {
      this.closeIsFinal = true;
      this.config.onAuthDialogNeeded("no_keyboard");
      return;
    }
    this.lastServerError = message;
    if (!isLogin) return;
    this.closeIsFinal = true;
    this.notifyFailureOnce(
      t("transport.relay.relayShell.authenticationFailed") + message,
    );
    try {
      this.ws?.close(1000);
    } catch {
      // Already closed.
    }
  }

  private startPingInterval(): void {
    this.stopPingInterval();
    this.pingInterval = setInterval(
      () => this.send({ type: "ping" }),
      this.pingMs,
    );
  }

  private stopPingInterval(): void {
    if (this.pingInterval) {
      clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
  }

  private clearConnectionTimeout(): void {
    if (this.connectionTimeout) clearTimeout(this.connectionTimeout);
    this.connectionTimeout = null;
  }

  private clearAllTimers(): void {
    this.stopPingInterval();
    this.clearConnectionTimeout();
  }

  private notifyFailureOnce(message: string, noRetry = false): void {
    if (this.hasNotifiedFailure) return;
    this.hasNotifiedFailure = true;
    const failure = { ...fromRelayMessage(message), origin: "relay" as const };
    this.config.onConnectionFailed(
      `${this.config.hostConfig.name}: ${message}`,
      noRetry
        ? {
            ...failure,
            stage: "session",
            hint: t("transport.relay.relayShell.tapRetryToBringIt"),
            noRetry,
          }
        : failure,
    );
  }
}
