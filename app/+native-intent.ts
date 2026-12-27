import { SESSION_LINK } from "@/core/links/session-link";
import { HOST_LINK } from "@/core/links/host-link";

/**
 * Links like ssh://host are not pages of the app. HostLinks reads them, so
 * the router starts at home, or stays where it is.
 */
export function redirectSystemPath({
  path,
  initial,
}: {
  path: string;
  initial: boolean;
}): string | null {
  if (SESSION_LINK.test(path) || HOST_LINK.test(path)) {
    return initial ? "/" : null;
  }
  return path;
}
