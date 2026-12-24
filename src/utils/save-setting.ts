import { t } from "@/i18n";
import { toUserMessage } from "@/core/errors";
import { toast } from "./toast";

/** Saves a setting in the background, and says so when it can't. */
export function saveSetting(work: Promise<unknown>): void {
  work.catch((error) =>
    toast.error(
      toUserMessage(error, t("settings.terminalCustomization.couldNotSave")),
    ),
  );
}
