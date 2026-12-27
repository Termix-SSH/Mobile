import { useCallback, useEffect, useRef, useState } from "react";
import { useSessionAccountId } from "@/core/accounts/session";
import { checkOpen } from "@/core/features/open-check";
import { noticeServerOnly } from "@/core/features/server-notice";
import { asServerHost, isSynced } from "@/core/sync";
import {
  fromError,
  saveOrigin,
  type ConnectFailure,
  type ConnectionOrigin,
  type Transport,
} from "@/core/transport";
import type { SSHHost } from "@/types";
import { toTerminalHostConfig } from "@/utils/hosts";
import { deviceWord } from "@/utils/device-word";
import { toast } from "@/utils/toast";
import { AppError, toUserMessage } from "@/core/errors";
import { accounts } from "@/core/accounts";
import type { RemoteFilesProtocol } from "@/core/api/modules/files";
import { openRemoteBackend } from "../backend/relay";
import { REMOTE_FILES } from "../remote";
import { createSftpBackend } from "../backend/sftp";
import type { FileBackend } from "../backend/types";
import { t as tr } from "@/i18n";

export type FileConnection =
  | { phase: "connecting"; via: Transport["kind"] | null }
  /** The relay connector is mounted and drives the login. */
  | { phase: "relay"; host: SSHHost }
  /** `relay` is the server's host while the connector holds its session. */
  | { phase: "ready"; backend: FileBackend; relay?: SSHHost }
  | { phase: "failed"; failure: ConnectFailure; fix?: ConnectionOrigin };

/** Failures where the next way to connect might still work. */
const FALL_THROUGH = new Set(["network", "proxy", "unavailable"]);

/** The server keeps the reason to itself unless a limit in Termix stopped it. */
function remoteFailure(
  error: unknown,
  protocol: RemoteFilesProtocol,
  host: SSHHost,
): ConnectFailure {
  const refused =
    error instanceof AppError && (error.status === 502 || error.status === 500);
  return {
    stage: refused ? "network" : "unavailable",
    message: refused
      ? tr("fileManager.connection.useFileBackend.remoteRefused", {
          name: host.name || host.ip,
          protocol: REMOTE_FILES[protocol].label,
        })
      : toUserMessage(error),
    hint: refused
      ? tr("fileManager.connection.useFileBackend.remoteRefusedHint", {
          deviceWord,
        })
      : "",
    origin: "relay",
  };
}

/** Same as the terminal: a try with another way to go gives up sooner. */
const FALLBACK_TIMEOUT_SECS = 8;

/**
 * Connects a files tab the way its host connects: the phone's SFTP first when
 * the plan says so, then the server's File Manager.
 */
export function useFileBackend(
  host: SSHHost,
  type: string,
  active: boolean,
  origin?: ConnectionOrigin,
  protocol?: RemoteFilesProtocol,
) {
  const accountId = useSessionAccountId();
  const protocolRef = useRef(protocol);
  protocolRef.current = protocol;
  const [state, setState] = useState<FileConnection>({
    phase: "connecting",
    via: null,
  });
  const [override, setOverride] = useState<ConnectionOrigin | undefined>(
    origin,
  );
  const run = useRef(0);
  // Reconnect when the host changes, not when a parent passes a new copy of it.
  const hostRef = useRef(host);
  hostRef.current = host;
  const backendRef = useRef<FileBackend | null>(null);
  const [started, setStarted] = useState(false);

  const closeBackend = () => {
    backendRef.current?.close();
    backendRef.current = null;
  };

  const connect = useCallback(async () => {
    const host = hostRef.current;
    const id = ++run.current;
    const live = () => id === run.current;
    closeBackend();
    setState({ phase: "connecting", via: null });
    const check = await checkOpen(accountId, host, true, type, override);
    if (!live()) return;
    if (check.blocked || !check.attempts.length) {
      setState({
        phase: "failed",
        failure: {
          stage: "unavailable",
          message:
            check.blocked?.reason ??
            tr("fileManager.connection.useFileBackend.canTConnect"),
          hint: "",
        },
        fix: check.blocked?.fix,
      });
      return;
    }
    noticeServerOnly(accountId, host, check.serverOnly);
    let last: ConnectFailure | null = null;
    for (const [i, transport] of check.attempts.entries()) {
      const hasNext = i < check.attempts.length - 1;
      if (transport.kind === "relay") {
        const serverHost =
          accountId && isSynced(accountId)
            ? await asServerHost(accountId, host).catch(() => host)
            : host;
        if (!live()) return;
        const remote = protocolRef.current;
        if (!remote) {
          setState({ phase: "relay", host: serverHost });
          return;
        }
        setState({ phase: "connecting", via: "relay" });
        const client = accounts.client(accountId ?? "");
        try {
          if (!client)
            throw new Error(tr("transport.origin.canTReachTheServer"));
          const backend = await openRemoteBackend(
            client,
            remote,
            serverHost.id,
          );
          if (!live()) {
            backend.close();
            return;
          }
          backendRef.current = backend;
          setState({ phase: "ready", backend });
        } catch (error) {
          if (live()) {
            setState({
              phase: "failed",
              failure: remoteFailure(error, remote, host),
            });
          }
        }
        return;
      }
      setState({ phase: "connecting", via: "local" });
      const backend = createSftpBackend(() => {
        if (!transport.openSession) {
          throw new Error(
            tr("fileManager.connection.useFileBackend.thisWayCanTOpen"),
          );
        }
        return transport.openSession(toTerminalHostConfig(host), {
          connectTimeoutSecs: hasNext ? FALLBACK_TIMEOUT_SECS : undefined,
          askPassphrase: true,
        });
      });
      try {
        await backend.home();
        if (!live()) {
          backend.close();
          return;
        }
        backendRef.current = backend;
        setState({ phase: "ready", backend });
        return;
      } catch (error) {
        backend.close();
        last = { ...fromError(error), origin: "local" };
        if (!live()) return;
        if (!hasNext || !FALL_THROUGH.has(last.stage)) break;
      }
    }
    // The phone can reach the wrong machine at a private address, so a refused
    // login is worth trying through the server too.
    const viaServer =
      last && last.stage !== "cancelled"
        ? await checkOpen(accountId, host, true, type, "server").catch(
            () => null,
          )
        : null;
    if (!live()) return;
    setState({
      phase: "failed",
      failure: last ?? {
        stage: "unavailable",
        message: tr("fileManager.connection.useFileBackend.canTConnect"),
        hint: "",
      },
      fix: viaServer?.attempts.some((t) => t.kind === "relay")
        ? "server"
        : undefined,
    });
  }, [accountId, host.id, type, override]);

  // Connect the first time the tab shows, not before.
  useEffect(() => {
    if (active && !started) setStarted(true);
  }, [active, started]);

  useEffect(() => {
    if (started) void connect();
  }, [started, connect]);

  useEffect(
    () => () => {
      run.current++;
      closeBackend();
    },
    [],
  );

  // The connector owns this session and ends it when it unmounts.
  const relayReady = useCallback((backend: FileBackend) => {
    setState((s) =>
      s.phase === "relay" ? { phase: "ready", backend, relay: s.host } : s,
    );
  }, []);

  const relayFailed = useCallback((failure: ConnectFailure) => {
    setState({ phase: "failed", failure: { ...failure, origin: "relay" } });
  }, []);

  /** Saves the origin on the host and connects that way. */
  const switchOrigin = useCallback(
    (next: ConnectionOrigin) => {
      setOverride(next);
      saveOrigin(accountId, hostRef.current.id, next).catch((err) =>
        toast.error(
          tr("fileManager.connection.useFileBackend.couldNotSaveHowThis"),
          err instanceof Error ? err.message : undefined,
        ),
      );
    },
    [accountId],
  );

  return {
    state,
    retry: connect,
    switchOrigin,
    relayReady,
    relayFailed,
  };
}
