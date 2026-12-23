import { LoadingState, Surface } from "@/ui";
import { ConnectionError } from "@/screens/sessions/shared";
import { t as tr } from "@/i18n";
import { deviceWord } from "@/utils/device-word";
import { RelayConnector } from "./RelayConnector";
import type { useFileBackend } from "./useFileBackend";

/** What shows while there is no connection yet. */
export function ConnectingView({
  conn,
  onClose,
}: {
  conn: ReturnType<typeof useFileBackend>;
  onClose?: () => void;
}) {
  if (conn.state.phase === "failed") {
    return (
      <ConnectionError
        failure={conn.state.failure}
        switchTo={conn.state.fix}
        onRetry={() => void conn.retry()}
        onSwitch={(o) => conn.switchOrigin(o)}
        onClose={onClose}
      />
    );
  }
  return (
    <Surface className="flex-1 items-center justify-center">
      <LoadingState
        label={
          conn.state.phase === "relay" ||
          (conn.state.phase === "connecting" && conn.state.via === "relay")
            ? tr("fileManager.connectingThroughTheServer")
            : conn.state.phase === "connecting" && conn.state.via === "local"
              ? tr("fileManager.connectingFromThis", { deviceWord })
              : tr("fileManager.connecting")
        }
      />
      {conn.state.phase === "relay" ? (
        <RelayConnector
          host={conn.state.host}
          onReady={conn.relayReady}
          onStatus={(s) => s.failure && conn.relayFailed(s.failure)}
        />
      ) : null}
    </Surface>
  );
}
