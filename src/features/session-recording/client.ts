import { useActiveClient } from "@/core/accounts";
import type { AccountClient } from "@/core/api/AccountClient";
import { SHOWCASE } from "@/showcase/enabled";
import { showcaseRecordingsClient } from "@/showcase/recordings";

/** The server the recordings are on. */
export function useRecordingsClient(): AccountClient | null {
  const client = useActiveClient();
  return client ?? (SHOWCASE ? showcaseRecordingsClient : null);
}
