import { useEffect, useState } from "react";
import type { AccountClient } from "@/core/api/AccountClient";
import {
  biometricName,
  clearSavedLogin,
  hasSavedLogin,
} from "@/core/accounts/saved-login";
import { SectionCard, SettingRow, Switch } from "@/ui";
import { t } from "@/i18n";
import { toUserMessage } from "@/core/errors";
import { toast } from "@/utils/toast";

/** Shows the saved Face ID sign in for a server, with a switch to drop it. */
export function SavedLoginRow({ client }: { client: AccountClient }) {
  const [name, setName] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    void (async () => {
      if (!(await hasSavedLogin(client).catch(() => false))) return;
      const label = await biometricName();
      if (live) setName(label);
    })();
    return () => {
      live = false;
    };
  }, [client]);

  if (!name) return null;
  return (
    <SectionCard title={t("accounts.savedLoginRow.signIn")}>
      <SettingRow
        label={t("accounts.savedLoginRow.signInWith", { name })}
        description={t("accounts.savedLoginRow.whenThisServerSignsYou")}
      >
        <Switch
          checked
          onChange={() => {
            void clearSavedLogin(client)
              .then(() => setName(null))
              .catch((e) => toast.error(toUserMessage(e)));
          }}
          accessibilityLabel={t("accounts.savedLoginRow.signInWith", {
            name,
          })}
        />
      </SettingRow>
    </SectionCard>
  );
}
