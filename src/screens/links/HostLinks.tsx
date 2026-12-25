import { useCallback, useEffect, useRef, useState } from "react";
import { Linking } from "react-native";
import { useRootNavigationState } from "expo-router";
import { useAppContext } from "@/contexts/AppContext";
import { useAppLock } from "@/contexts/AppLockContext";
import { useRepositories } from "@/core/data/hooks";
import { useCapability } from "@/core/features";
import { requestHostForm } from "@/core/links/host-form";
import { readHostCode } from "@/core/links/host-code";
import { HOST_LINK } from "@/core/links/host-link";
import {
  findSessionHost,
  parseSessionLink,
  SESSION_LINK,
  sessionTarget,
} from "@/core/links/session-link";
import { useOpenHostAs } from "@/screens/hosts/useOpenHost";
import { openTab } from "@/screens/shell/navigate";
import { useConfirm } from "@/ui";
import { toast } from "@/utils/toast";
import { t } from "@/i18n";

// Android hands the same startup link to every relaunch; use it once.
let initialRead = false;

const TABS = { ssh: "terminal", rdp: "rdp", vnc: "vnc" };

/**
 * Links from other apps to a machine (ssh, rdp, vnc) and Termix add host
 * links. Nothing connects or saves before the person says so: a saved host
 * asks first, any other opens a filled form.
 */
export function HostLinks() {
  const { authFlowVisible, welcomeVisible } = useAppContext();
  const { enabled, locked } = useAppLock();
  const started = Boolean(useRootNavigationState()?.key);
  const ready =
    started && !authFlowVisible && !welcomeVisible && !(enabled && locked);
  const repos = useRepositories();
  const confirm = useConfirm();
  const openHostAs = useOpenHostAs();
  const canQuickConnect = useCapability("host.quickConnect");
  const [waiting, setWaiting] = useState<string | null>(null);
  const asking = useRef(false);

  const run = useCallback(
    async (url: string) => {
      const link = parseSessionLink(url);
      const draft = readHostCode(url);
      if (!draft) {
        toast.error(t("links.hostLinks.unreadable"));
        return;
      }
      if (!link) {
        requestHostForm({ form: "add", draft });
        openTab("/(tabs)/hosts?action=link");
        return;
      }
      const hosts = await repos.hosts.list().catch(() => []);
      const host = findSessionHost(hosts, link);
      if (!host) {
        requestHostForm(
          link.protocol === "ssh" && canQuickConnect
            ? { form: "quick", link }
            : { form: "add", draft },
        );
        openTab("/(tabs)/hosts?action=link");
        return;
      }
      const yes = await confirm({
        title: t("links.hostLinks.connectTo", { name: host.name || host.ip }),
        description: t("links.hostLinks.linkAsks", {
          protocol: link.protocol.toUpperCase(),
          target: sessionTarget(link),
        }),
        confirmLabel: t("links.hostLinks.connect"),
        destructive: false,
      });
      if (yes && !(await openHostAs(host, TABS[link.protocol]))) {
        toast.error(t("links.openLinkHost.couldNotOpenThatHost"));
      }
    },
    [canQuickConnect, confirm, openHostAs, repos],
  );

  useEffect(() => {
    const take = (url: string | null) => {
      if (url && (SESSION_LINK.test(url) || HOST_LINK.test(url))) {
        setWaiting(url);
      }
    };
    const sub = Linking.addEventListener("url", (event) => take(event.url));
    if (!initialRead) {
      initialRead = true;
      void Linking.getInitialURL()
        .then(take)
        .catch(() => {});
    }
    return () => sub.remove();
  }, []);

  // A link waits for the app, its lock and the sign in screens. One that comes
  // while a question is open is dropped, so nothing changes under a finger.
  useEffect(() => {
    if (!waiting || !ready) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setWaiting(null);
    if (asking.current) return;
    asking.current = true;
    void run(waiting).finally(() => {
      asking.current = false;
    });
  }, [waiting, ready, run]);

  return null;
}
