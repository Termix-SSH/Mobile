import type { ServerOnly } from "@/core/transport";
import { t } from "@/i18n";
import { deviceWord } from "@/utils/device-word";
import { toast } from "@/utils/toast";

const said = new Set<string>();

/**
 * Says once per host that it goes through the server because the phone can't
 * do its sign in.
 */
export function noticeServerOnly(
  accountId: string | null,
  host: { id: number },
  reason: ServerOnly | undefined,
): void {
  if (!reason) return;
  const key = `${accountId ?? "device"}:${host.id}`;
  if (said.has(key)) return;
  said.add(key);
  toast.info(
    t("features.serverNotice.connectingThroughTheServer"),
    t("features.serverNotice.theCanTDoIt", {
      title: reason.title,
      deviceWord,
    }),
  );
}

/** Test seam. */
export function resetServerNotices(): void {
  said.clear();
}
