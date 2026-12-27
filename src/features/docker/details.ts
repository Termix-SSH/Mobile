import { dateTime } from "@/utils/date-time";
import { t } from "@/i18n";

/** What `docker inspect` says about one container, the parts shown here. */
export interface ContainerInspect {
  Id?: string;
  Created?: string;
  RestartCount?: number;
  State?: {
    Running?: boolean;
    StartedAt?: string;
    FinishedAt?: string;
    ExitCode?: number;
    Error?: string;
  };
  Config?: {
    Image?: string;
    User?: string;
    WorkingDir?: string;
    Cmd?: string[] | null;
    Entrypoint?: string[] | null;
    Env?: string[] | null;
    Labels?: Record<string, string> | null;
  };
  HostConfig?: {
    RestartPolicy?: { Name?: string };
    PortBindings?: Record<
      string,
      { HostIp?: string; HostPort?: string }[] | null
    > | null;
  };
  Mounts?: {
    Type?: string;
    Name?: string;
    Source?: string;
    Destination?: string;
    RW?: boolean;
  }[];
  NetworkSettings?: {
    Networks?: Record<
      string,
      { IPAddress?: string; GlobalIPv6Address?: string } | null
    > | null;
  };
}

export interface Fact {
  label: string;
  value: string;
}

export interface ContainerFacts {
  general: Fact[];
  ports: Fact[];
  volumes: Fact[];
  networks: Fact[];
  /** Often holds passwords, so the screen hides the values first. */
  env: Fact[];
  labels: Fact[];
}

/** Reads the JSON `docker inspect` prints: a list with one container. */
export function parseInspect(output: string): ContainerInspect {
  const parsed = JSON.parse(output) as ContainerInspect[] | ContainerInspect;
  const found = Array.isArray(parsed) ? parsed[0] : parsed;
  if (!found) throw new Error(t("docker.containerDetail.failedToLoadDetails"));
  return found;
}

/** Docker writes year 1 for a container that never started. */
const when = (value: string | undefined) =>
  value && !value.startsWith("0001-") ? dateTime(value) : "";

const anyAddress = (ip: string | undefined) =>
  !ip || ip === "0.0.0.0" || ip === "::";

export function containerFacts(found: ContainerInspect): ContainerFacts {
  const { Config: config = {}, State: state = {} } = found;
  const row = (label: string, value: string | undefined): Fact[] =>
    value ? [{ label, value }] : [];
  return {
    general: [
      ...row(t("docker.containerDetail.image"), config.Image),
      ...row(t("docker.containerDetail.id"), found.Id?.slice(0, 12)),
      ...row(
        t("docker.containerDetail.command"),
        [...(config.Entrypoint ?? []), ...(config.Cmd ?? [])].join(" "),
      ),
      ...row(t("docker.containerDetail.user"), config.User),
      ...row(t("docker.containerDetail.workingFolder"), config.WorkingDir),
      ...row(
        t("docker.containerDetail.restartPolicy"),
        found.HostConfig?.RestartPolicy?.Name,
      ),
      ...row(t("docker.containerDetail.created"), when(found.Created)),
      ...row(t("docker.containerDetail.started"), when(state.StartedAt)),
      ...(state.Running || !when(state.FinishedAt)
        ? []
        : [
            ...row(t("docker.containerDetail.stopped"), when(state.FinishedAt)),
            ...row(
              t("docker.containerDetail.exitCode"),
              String(state.ExitCode ?? 0),
            ),
          ]),
      ...row(
        t("docker.containerDetail.restarts"),
        found.RestartCount ? `${found.RestartCount}` : "",
      ),
      ...row(t("docker.containerDetail.problem"), state.Error),
    ],
    ports: Object.entries(found.HostConfig?.PortBindings ?? {}).flatMap(
      ([label, bindings]) =>
        (bindings ?? []).map((b) => ({
          label,
          value: `${anyAddress(b.HostIp) ? "" : `${b.HostIp}:`}${
            b.HostPort || t("docker.containerDetail.anyPort")
          }`,
        })),
    ),
    volumes: (found.Mounts ?? []).map((mount) => ({
      label: mount.Destination ?? "",
      value: `${
        (mount.Type === "volume" ? mount.Name : mount.Source) ||
        mount.Type ||
        ""
      }${mount.RW === false ? ` (${t("docker.containerDetail.readOnly")})` : ""}`,
    })),
    networks: Object.entries(found.NetworkSettings?.Networks ?? {}).map(
      ([label, network]) => ({
        label,
        value:
          [network?.IPAddress, network?.GlobalIPv6Address]
            .filter(Boolean)
            .join(", ") || "-",
      }),
    ),
    env: (config.Env ?? []).map((item) => {
      const at = item.indexOf("=");
      return at < 0
        ? { label: item, value: "" }
        : { label: item.slice(0, at), value: item.slice(at + 1) };
    }),
    labels: Object.entries(config.Labels ?? {}).map(([label, value]) => ({
      label,
      value,
    })),
  };
}
