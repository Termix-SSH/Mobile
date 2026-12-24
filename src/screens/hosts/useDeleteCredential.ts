import { useRepositories } from "@/core/data/hooks";
import type { Credential } from "@/types";
import { useConfirm } from "@/ui";
import { toast } from "@/utils/toast";
import { t } from "@/i18n";
import { toUserMessage } from "@/core/errors";

/** Asks first, then deletes a saved credential. True when it is gone. */
export function useDeleteCredential() {
  const confirm = useConfirm();
  const repos = useRepositories();
  return async (credential: Credential): Promise<boolean> => {
    const ok = await confirm({
      title: t("hosts.credentialListModal.deleteCredential"),
      description: t(
        "hosts.credentialListModal.willBePermanentlyDeletedHosts",
        {
          name: credential.name,
        },
      ),
      confirmLabel: t("hosts.credentialListModal.delete"),
      destructive: true,
    });
    if (!ok) return false;
    try {
      await repos.credentials.remove(credential.id);
      toast.success(
        t("hosts.credentialListModal.deleted", { name: credential.name }),
      );
      return true;
    } catch (e: any) {
      toast.error(
        toUserMessage(
          e,
          t("hosts.credentialListModal.couldNotDeleteTheCredential"),
        ),
      );
      return false;
    }
  };
}
