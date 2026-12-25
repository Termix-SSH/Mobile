import { LOCAL_ACCOUNT_ID } from "@/core/accounts/types";
import { repositoriesFor } from "@/core/data/repositories";
import type { HostConnectRepository } from "@/core/data/types";
import { AppError } from "@/core/errors";
import { isSshEngineAvailable, openDisplay } from "@/modules/termix-ssh";
import type { HostSession, Transport } from "../types";
import { NeedsServerError } from "./auth-support";
import { closeAll, openChain, openJumps, type ChainHandlers } from "./chain";
import { autoAnswer, detectWarpgate } from "./kbd";
import { LocalShell } from "./LocalShell";
import { LocalTelnetShell } from "./LocalTelnetShell";
import { proxiesOf } from "./resolve";
import { deviceWord } from "@/utils/device-word";
import { t } from "@/i18n";

export const NO_ENGINE = t("transport.local.thisBuildHasNoSsh");
export const NO_DEVICE_STORE = t("transport.local.theHostsOnThisAre", {
  deviceWord,
});
export const NO_SERVER_COPY = t("transport.local.thisServerSHostsAre", {
  deviceWord,
});

const deviceRepo = (): HostConnectRepository | undefined =>
  repositoriesFor({ id: LOCAL_ACCOUNT_ID, kind: "local" }, null).connect;

/**
 * Runs a login with nobody to ask, from saved logins only. Warpgate wants a
 * browser visit, so there the server has to do it.
 */
async function unattended<T>(
  run: (askKbd: ChainHandlers["askKbd"]) => Promise<T>,
): Promise<T> {
  let warpgate = false;
  try {
    return await run(async (req, login) => {
      if (detectWarpgate(req)) {
        warpgate = true;
        return null;
      }
      return autoAnswer(req.prompts, login.password);
    });
  } catch (err) {
    if (!warpgate) throw err;
    throw new NeedsServerError({
      title: "Warpgate",
      message: t("transport.local.warpgateNeedsABrowser", { deviceWord }),
    });
  }
}

/**
 * The phone opening SSH itself, through modules/termix-ssh. `repo` is the
 * account's local store; without one there is nothing to connect with.
 */
export function createLocalTransport(
  engine: boolean,
  repo: () => HostConnectRepository | undefined = deviceRepo,
  noStoreReason = NO_DEVICE_STORE,
): Transport {
  const reason = () =>
    !engine ? NO_ENGINE : repo() ? undefined : noStoreReason;
  const refuse = () => new AppError(reason() ?? "", "TRANSPORT_UNAVAILABLE");
  return {
    kind: "local",
    provides: ["shell", "exec", "sftp", "forward", "tcp"],
    get available() {
      return !reason();
    },
    get unavailableReason() {
      return reason();
    },
    openShell(options) {
      if (reason()) throw refuse();
      return options.protocol === "telnet"
        ? new LocalTelnetShell(options, repo)
        : new LocalShell(options, repo);
    },
    async openSession(host, options = {}): Promise<HostSession> {
      if (reason()) throw refuse();
      // Only saved logins and a trusted (or first seen) host key. The one thing
      // it may ask for is the passphrase of a locked key.
      const chain = await unattended((askKbd) =>
        openChain(repo(), host, null, {
          askHostKey: null,
          askKbd,
          signal: options.signal,
          connectTimeoutSecs: options.connectTimeoutSecs,
          askPassphrase: options.askPassphrase ? "all" : undefined,
        }),
      );
      const { target } = chain;
      return {
        exec: (command, opts) => target.exec(command, opts),
        sftp: target.sftp,
        ssh: target,
        close: async () => closeAll([...chain.hops, target]),
      };
    },
    async openDisplay(host, target, handlers, options = {}) {
      if (reason()) throw refuse();
      const store = repo();
      const profile =
        host.id > 0 && store ? await store.profile(host.id) : null;
      const hops = await unattended((askKbd) =>
        openJumps(
          store,
          host,
          (host.jumpHosts ?? []).map((j) => j.hostId),
          { askHostKey: null, askKbd, signal: options.signal },
        ),
      );
      try {
        const display = await openDisplay(
          { ...target, host: host.ip, proxies: proxiesOf(profile?.socks5) },
          {
            ...handlers,
            onClosed: (reason) => {
              closeAll(hops);
              handlers.onClosed?.(reason);
            },
          },
          hops[hops.length - 1],
        );
        return {
          display,
          close: () => {
            display.close();
            closeAll(hops);
          },
        };
      } catch (err) {
        closeAll(hops);
        throw err;
      }
    },
  };
}

export const localTransport = createLocalTransport(isSshEngineAvailable);
