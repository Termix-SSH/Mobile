import { useState } from "react";
import { toUserMessage } from "@/core/errors";
import { t as tr } from "@/i18n";
import { toast } from "@/utils/toast";

export type Run = (
  label: string,
  fn: () => Promise<unknown>,
) => Promise<boolean>;

/** The line that says what is being done, and its errors. */
export function useBusy() {
  const [busy, setBusy] = useState<string | null>(null);

  const run: Run = async (label, fn) => {
    setBusy(label);
    try {
      await fn();
      return true;
    } catch (e) {
      toast.error(toUserMessage(e, tr("fileManager.failed", { label })));
      return false;
    } finally {
      setBusy(null);
    }
  };

  return { busy, setBusy, run };
}
