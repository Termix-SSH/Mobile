import { useEffect, useState } from "react";
import {
  setPassphrasePrompter,
  type PassphraseRequest,
} from "@/core/transport/local/passphrase";
import { PromptSheet } from "@/ui";
import { t } from "@/i18n";

interface Pending extends PassphraseRequest {
  resolve: (passphrase: string | null) => void;
}

/** Asks for the passphrase of a locked SSH key. Mounted once. */
export function PassphrasePromptHost() {
  const [pending, setPending] = useState<Pending | null>(null);

  useEffect(
    () =>
      setPassphrasePrompter(
        (request) =>
          new Promise((resolve) => setPending({ ...request, resolve })),
      ),
    [],
  );

  const finish = (passphrase: string | null) => {
    pending?.resolve(passphrase);
    setPending(null);
  };

  const description = pending
    ? [
        pending.retry
          ? t("exec.passphrasePromptHost.thatPassphraseWasWrong")
          : null,
        t("exec.passphrasePromptHost.theKeyForIsLocked", {
          hostName: pending.hostName,
        }),
        t("exec.passphrasePromptHost.itIsKeptUntilYou"),
      ]
        .filter(Boolean)
        .join(" ")
    : undefined;

  return (
    <PromptSheet
      visible={pending !== null}
      title={t("exec.passphrasePromptHost.keyPassphrase")}
      description={description}
      placeholder={t("exec.passphrasePromptHost.passphrase")}
      confirmLabel={t("exec.passphrasePromptHost.unlock")}
      secureTextEntry
      validate={(value) => value.length > 0}
      onSubmit={(value) => finish(value)}
      onCancel={() => finish(null)}
    />
  );
}
