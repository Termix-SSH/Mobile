import { useCallback, useRef, useState, type RefObject } from "react";
import type { useSessionRepositories } from "@/core/data/hooks";
import { realSecret } from "@/core/secret-refs";
import type { HostConnection } from "@/core/transport";
import { t } from "@/i18n";
import type { SSHHost } from "@/types";
import { showToast } from "@/utils/toast";
import { PASSWORD_FILL_PREF, hostCanFill } from "./password-fill";
import { PromptWatcher, pickPassword } from "./password-prompt";
import type { FillChoice } from "./PasswordFillSheet";

/** Password and sudo prompts: offer the saved password, asking first. */
export function usePasswordFill({
  watcherRef,
  hostRef,
  fillOn,
  lastCommand,
  repos,
  connRef,
}: {
  watcherRef: RefObject<PromptWatcher | null>;
  hostRef: RefObject<SSHHost>;
  fillOn: boolean;
  lastCommand: () => string;
  repos: ReturnType<typeof useSessionRepositories>;
  connRef: RefObject<HostConnection | null>;
}) {
  const [fillAsk, setFillAsk] = useState<{ sudo: boolean } | null>(null);
  const fillOnRef = useRef(fillOn);
  fillOnRef.current = fillOn;
  const fill = useCallback(
    async (sudo: boolean) => {
      const h = hostRef.current;
      const full = await repos.hosts.get(h.id).catch(() => null);
      const password = pickPassword(sudo, {
        password: realSecret(full?.password ?? h.password),
        sudoPassword: realSecret(full?.sudoPassword ?? h.sudoPassword),
      });
      if (!password) {
        watcherRef.current?.settle(false);
        showToast.warning(t("terminal.noSavedPasswordForThis"));
        return;
      }
      // Straight to the host, so it never reaches history.
      connRef.current?.sendInput(`${password}\r`);
      watcherRef.current?.settle(true);
    },
    [repos, hostRef, connRef, watcherRef],
  );
  const fillRef = useRef(fill);
  fillRef.current = fill;
  if (!watcherRef.current) {
    watcherRef.current = new PromptWatcher({
      settings: () => ({
        passwordPromptAutoFill: fillOnRef.current,
        sudoPasswordAutoFill:
          hostRef.current.terminalConfig?.sudoPasswordAutoFill === true,
      }),
      canFill: () => hostCanFill(hostRef.current),
      lastCommand,
      offer: (sudo) => {
        repos.hostPrefs
          .get(hostRef.current, PASSWORD_FILL_PREF)
          .catch(() => null)
          .then((pref) => {
            if (pref === "always") void fillRef.current(sudo);
            else setFillAsk({ sudo });
          });
      },
    });
  }
  const onFillChoice = useCallback(
    (choice: FillChoice) => {
      const ask = fillAsk;
      setFillAsk(null);
      if (!ask) return;
      if (choice === "no") {
        watcherRef.current?.settle(false);
        return;
      }
      if (choice === "always") {
        repos.hostPrefs
          .set(hostRef.current, PASSWORD_FILL_PREF, "always")
          .catch(() => {});
      }
      void fill(ask.sudo);
    },
    [fillAsk, fill, repos, hostRef, watcherRef],
  );

  return { fillAsk, onFillChoice };
}
