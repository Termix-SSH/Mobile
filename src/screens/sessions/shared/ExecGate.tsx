import type { ReactNode } from "react";
import type { ExecRunner, ExecTarget } from "@/core/exec";
import type { ConnectionOrigin } from "@/core/transport";
import type { SSHHost } from "@/types";
import { LoadingState, Surface } from "@/ui";
import { ConnectionError } from "./ConnectionError";
import { t } from "@/i18n";

/**
 * Shows connecting and failure states for a feature that runs on the phone
 * or through the server, then renders the right side once it is known.
 */
export function ExecGate({
  target,
  onRetry,
  onSwitch,
  onClose,
  local,
  relay,
}: {
  target: ExecTarget;
  onRetry: () => void;
  onSwitch: (origin: ConnectionOrigin) => void;
  onClose?: () => void;
  local: (runner: ExecRunner) => ReactNode;
  /** Left out by features that only run over the phone's SSH. */
  relay?: (host: SSHHost) => ReactNode;
}) {
  if (target.phase === "local") return <>{local(target.runner)}</>;
  if (target.phase === "relay") return <>{relay?.(target.host)}</>;
  if (target.phase === "failed") {
    return (
      <ConnectionError
        failure={target.failure}
        switchTo={target.fix}
        onRetry={onRetry}
        onSwitch={onSwitch}
        onClose={onClose}
      />
    );
  }
  return (
    <Surface className="flex-1 justify-center">
      <LoadingState label={t("sessions.shared.execGate.connecting")} />
    </Surface>
  );
}
