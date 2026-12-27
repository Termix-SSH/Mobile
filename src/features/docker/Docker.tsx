import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, RefreshControl } from "react-native";
import { Spinner } from "@/ui/Spinner";
import {
  ContainerIcon,
  SyncIcon,
  PlayIcon,
  SquareIcon,
  PauseIcon,
  TrashIcon,
  ShieldCheckIcon,
} from "@/ui/icons";
import {
  SSHHost,
  DockerContainer,
  DockerContainerAction,
  SessionAuthOverrides,
} from "@/types";
import {
  ActionRow,
  Badge,
  Button,
  List,
  ListGroup,
  ListRow,
  SearchBox,
  Segmented,
  Tabs,
  useConfirm,
  type MenuItem,
} from "@/ui";
import { useBottomInset } from "@/ui/bottom-inset";
import { useThemeColor } from "@/contexts/ThemeContext";
import { SPACE } from "@/constants/tokens";
import { toast } from "@/utils/toast";
import { useExecTarget, usePoll, type ExecRunner } from "@/core/exec";
import {
  SessionFrame,
  useSessionConnect,
  AuthDialogs,
  ExecGate,
} from "@/screens/sessions/shared";
import { useSessionClient } from "@/core/accounts/session";
import { cleanName, isRunning, stateLabel } from "./container";
import { ContainerDetail } from "./ContainerDetail";
import { StacksView } from "./StacksView";
import { createLocalDockerBackend } from "./backend/local";
import { createRelayDockerBackend } from "./backend/relay";
import { hostStacksOn } from "./backend/stacks-setting";
import type { DockerBackend, DockerCheck } from "./backend/types";
import { deviceWord } from "@/utils/device-word";
import { t } from "@/i18n";
import { toUserMessage } from "@/core/errors";

interface DockerProps {
  host: SSHHost;
  isVisible: boolean;
}

type StatusFilter = "all" | "running" | "stopped";
type Section = "containers" | "stacks";

/** Docker for a host: over the phone's SSH, or the server's Docker plugin. */
export function Docker({ host, isVisible }: DockerProps) {
  const { target, retry, switchOrigin } = useExecTarget(
    host,
    "docker",
    isVisible,
  );
  if (!isVisible) return null;
  return (
    <ExecGate
      target={target}
      onRetry={() => void retry()}
      onSwitch={switchOrigin}
      local={(runner) => <LocalDocker host={host} runner={runner} />}
      relay={(serverHost) => <RelayDocker host={serverHost} />}
    />
  );
}

function preferredRuntime(host: SSHHost): "docker" | "podman" {
  return host.pluginSettings?.docker?.containerRuntime === "podman"
    ? "podman"
    : "docker";
}

function LocalDocker({ host, runner }: { host: SSHHost; runner: ExecRunner }) {
  const [sudo, setSudo] = useState(false);
  const backend = useMemo(
    () =>
      createLocalDockerBackend(runner, {
        prefer: preferredRuntime(host),
        sudo,
        stacks: hostStacksOn(host),
      }),
    [runner, host, sudo],
  );
  return (
    <DockerView
      host={host}
      backend={backend}
      onUseSudo={sudo ? undefined : () => setSudo(true)}
    />
  );
}

/** Opens the server's Docker session for `host`, then shows the same view. */
function RelayDocker({ host }: { host: SSHHost }) {
  const client = useSessionClient();
  const [ready, setReady] = useState(false);
  const transport = useMemo(
    () => ({
      prefix: "docker",
      connect: (
        sessionId: string,
        h: SSHHost,
        _userId: string | undefined,
        overrides: SessionAuthOverrides,
      ) => client.api.docker.dockerConnect(sessionId, h.id, overrides),
      submitTotp: (sessionId: string, code: string) =>
        client.api.docker.dockerConnectTOTP(sessionId, code),
      submitWarpgate: (sessionId: string, url: string, key?: string) =>
        client.api.docker.dockerConnectBrowserSignIn(sessionId, url, key),
      keepAlive: (sessionId: string) =>
        client.api.docker.dockerKeepAlive(sessionId),
      disconnect: (sessionId: string) =>
        client.api.docker.dockerDisconnect(sessionId),
    }),
    [client],
  );
  const conn = useSessionConnect(host, transport, async () => setReady(true), {
    autoConnect: true,
    keepAliveMs: 30000,
  });
  const sessionRef = useRef(conn.sessionId);
  sessionRef.current = conn.sessionId;
  const backend = useMemo(
    () =>
      createRelayDockerBackend(
        client,
        () => sessionRef.current.current ?? "",
        host,
      ),
    [client, host],
  );

  const dialogs = (
    <AuthDialogs
      state={conn.state}
      errorMessage={conn.errorMessage}
      onSubmitTotp={conn.submitTotp}
      onSubmitWarpgate={conn.submitWarpgate}
      browserSignIn={conn.browserSignIn}
      onSubmitAuth={conn.submitAuth}
      onCancel={conn.cancelAuth}
    />
  );

  if (conn.state !== "connected" || !ready) {
    return (
      <>
        <SessionFrame
          title={host.name}
          subtitle={t("docker.docker")}
          status={conn.state === "error" ? "error" : "loading"}
          loadingLabel={t("docker.connectingToDocker")}
          errorMessage={conn.errorMessage}
          failure={conn.state === "error" ? conn.failure : null}
          onRetry={conn.state === "error" ? conn.retry : undefined}
          logEntries={conn.logEntries}
          isConnecting={conn.state === "connecting" || conn.state === "idle"}
          isConnected={false}
          hasConnectionError={conn.state === "error"}
          onLogClear={conn.logClear}
        />
        {dialogs}
      </>
    );
  }
  return (
    <>
      <DockerView host={host} backend={backend} />
      {dialogs}
    </>
  );
}

export function DockerView({
  host,
  backend,
  onUseSudo,
}: {
  host: SSHHost;
  backend: DockerBackend;
  /** Offered when the login user can't reach the Docker daemon. */
  onUseSudo?: () => void;
}) {
  const color = useThemeColor();
  const bottom = useBottomInset();
  const confirm = useConfirm();
  const [section, setSection] = useState<Section>("containers");
  const [check, setCheck] = useState<DockerCheck | null>(null);
  const [checkError, setCheckError] = useState("");
  const [containers, setContainers] = useState<DockerContainer[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const selected = containers.find((c) => c.id === openId);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [stacksOn, setStacksOn] = useState(false);

  useEffect(() => {
    let cancelled = false;
    backend.stacksEnabled().then(
      (on) => {
        if (cancelled) return;
        setStacksOn(on);
        if (!on) setSection("containers");
      },
      () => {},
    );
    return () => {
      cancelled = true;
    };
  }, [backend]);

  const failing = useRef(false);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      try {
        let current = check;
        if (!current?.available) {
          current = await backend.check();
          setCheck(current);
          setCheckError("");
          if (!current.available) return;
        }
        setContainers(await backend.containers(signal));
        failing.current = false;
      } catch (e) {
        if (signal?.aborted) return;
        if (!check) {
          setCheckError(toUserMessage(e, t("docker.dockerDidNotAnswer")));
        } else if (!signal || !failing.current) {
          // Polling says it once, not every five seconds.
          failing.current = true;
          toast.error(toUserMessage(e, t("docker.failedToLoadContainers")));
        }
      } finally {
        if (!signal?.aborted) setLoaded(true);
      }
    },
    [backend, check],
  );

  usePoll(load, {
    intervalMs: 5000,
    enabled: section === "containers" && !selected,
  });

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await load();
    } finally {
      setRefreshing(false);
    }
  }, [load]);

  const runAction = useCallback(
    async (c: DockerContainer, action: DockerContainerAction) => {
      const name = cleanName(c.name);
      if (action === "remove" || action === "stop") {
        const ok = await confirm({
          title:
            action === "remove"
              ? t("docker.remove", { name })
              : t("docker.stop", { name }),
          description:
            action === "remove"
              ? t("docker.theContainerIsStoppedAnd")
              : t("docker.anythingRunningInItStops"),
          confirmLabel:
            action === "remove" ? t("docker.remove2") : t("docker.stop2"),
          destructive: true,
        });
        if (!ok) return false;
      }
      setBusyId(c.id);
      try {
        await backend.action(c.id, action);
        toast.success(`${action} | ${name}`);
        await load();
        return true;
      } catch (e) {
        toast.error(toUserMessage(e, t("docker.failedTo", { action })));
        return false;
      } finally {
        setBusyId(null);
      }
    },
    [backend, load, confirm],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return containers.filter((c) => {
      if (statusFilter === "running" && !isRunning(c)) return false;
      if (statusFilter === "stopped" && isRunning(c)) return false;
      if (!q) return true;
      return (
        cleanName(c.name).toLowerCase().includes(q) ||
        c.image?.toLowerCase().includes(q) ||
        c.id?.toLowerCase().includes(q)
      );
    });
  }, [containers, query, statusFilter]);

  if (selected) {
    return (
      <ContainerDetail
        backend={backend}
        container={selected}
        onBack={() => setOpenId(null)}
        onAction={runAction}
      />
    );
  }

  const unavailable = check && !check.available;
  const needsSudo =
    unavailable && check?.code === "PERMISSION_DENIED" && !!onUseSudo;
  const frameStatus = !loaded
    ? "loading"
    : checkError
      ? "error"
      : unavailable
        ? "empty"
        : section === "containers" && filtered.length === 0
          ? "empty"
          : "ready";

  const listed = loaded && !unavailable && !checkError;

  return (
    <SessionFrame
      title={host.name}
      subtitle={
        backend.via === "local"
          ? t("docker.dockerThis", { deviceWord })
          : t("docker.docker")
      }
      status={frameStatus}
      loadingLabel={t("docker.lookingForDocker")}
      errorMessage={checkError}
      onRetry={checkError ? () => void refresh() : undefined}
      emptyMessage={
        unavailable
          ? (check?.error ?? t("docker.dockerIsNotAvailableOn"))
          : containers.length === 0
            ? t("docker.noContainersFound")
            : t("docker.noContainersMatchYourFilters")
      }
      emptyIcon={needsSudo ? ShieldCheckIcon : ContainerIcon}
      emptyAction={
        needsSudo ? (
          <Button onPress={onUseSudo}>{t("docker.useSudo")}</Button>
        ) : undefined
      }
      toolbar={
        listed ? (
          <>
            {stacksOn ? (
              <Tabs<Section>
                value={section}
                onChange={setSection}
                options={[
                  { id: "containers", label: t("docker.containers") },
                  { id: "stacks", label: t("docker.stacks") },
                ]}
              />
            ) : null}
            {section === "containers" ? (
              <>
                <ActionRow fit>
                  <Button
                    variant="normal"
                    icon={<SyncIcon />}
                    loading={refreshing}
                    onPress={() => void refresh()}
                  >
                    {t("docker.refresh")}
                  </Button>
                  <SearchBox
                    value={query}
                    onChangeText={setQuery}
                    placeholder={t("docker.searchContainers")}
                    containerClassName="min-w-0 flex-1"
                  />
                </ActionRow>
                <ActionRow fit>
                  <Segmented<StatusFilter>
                    value={statusFilter}
                    onChange={setStatusFilter}
                    accessibilityLabel={t("docker.filter")}
                    className="flex-1"
                    options={[
                      { value: "all", label: t("docker.all") },
                      { value: "running", label: t("docker.running") },
                      { value: "stopped", label: t("docker.stopped") },
                    ]}
                  />
                </ActionRow>
              </>
            ) : null}
          </>
        ) : undefined
      }
    >
      {section === "stacks" && stacksOn ? (
        <StacksView backend={backend} />
      ) : (
        <ScrollView
          className="flex-1"
          contentContainerClassName="p-3"
          contentContainerStyle={{ paddingBottom: bottom + SPACE[3] }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              tintColor={color("fg-dim")}
              colors={[color("fg-dim")]}
              onRefresh={refresh}
            />
          }
        >
          <List>
            <ListGroup count={filtered.length}>
              {t("docker.containers")}
            </ListGroup>
            {filtered.map((c) => (
              <ContainerRow
                key={c.id}
                container={c}
                busy={busyId === c.id}
                onPress={() => setOpenId(c.id)}
                onAction={(a) => void runAction(c, a)}
              />
            ))}
          </List>
        </ScrollView>
      )}
    </SessionFrame>
  );
}

/** What the row menu of a container offers in its current state. */
function containerMenu(
  c: DockerContainer,
  run: (a: DockerContainerAction) => void,
): MenuItem[] {
  const running = isRunning(c);
  return [
    running
      ? {
          id: "stop",
          icon: SquareIcon,
          label: t("docker.stop2"),
          onPress: () => run("stop"),
        }
      : {
          id: "start",
          icon: PlayIcon,
          label: t("docker.start"),
          onPress: () => run("start"),
        },
    {
      id: "restart",
      icon: SyncIcon,
      label: t("docker.restart"),
      onPress: () => run("restart"),
    },
    running
      ? {
          id: "pause",
          icon: PauseIcon,
          label: t("docker.pause"),
          onPress: () => run("pause"),
        }
      : {
          id: "unpause",
          icon: PlayIcon,
          label: t("docker.unpause"),
          onPress: () => run("unpause"),
        },
    {
      id: "remove",
      icon: TrashIcon,
      label: t("docker.remove2"),
      destructive: true,
      separated: true,
      onPress: () => run("remove"),
    },
  ];
}

function ContainerRow({
  container,
  busy,
  onPress,
  onAction,
}: {
  container: DockerContainer;
  busy: boolean;
  onPress: () => void;
  onAction: (a: DockerContainerAction) => void;
}) {
  const running = isRunning(container);
  return (
    <ListRow
      title={cleanName(container.name)}
      meta={container.image}
      tone={running ? "ok" : "off"}
      trailing={
        busy ? (
          <Spinner size="small" />
        ) : (
          <Badge variant={running ? "ok" : "neutral"}>
            {stateLabel(container)}
          </Badge>
        )
      }
      menu={busy ? undefined : containerMenu(container, onAction)}
      menuLabel={t("docker.moreActions")}
      onPress={onPress}
    />
  );
}
