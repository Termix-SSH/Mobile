import { useMemo } from "react";
import { View } from "react-native";
import { PlusIcon, TrashIcon } from "@/ui/icons";
import {
  Button,
  Field,
  FieldRow,
  IconButton,
  Input,
  SectionCard,
  Segmented,
  Select,
  SettingRow,
  Switch,
  Text,
  digits,
} from "@/ui";
import type {
  HostFormEditor,
  HostFormTabProps,
  HostFormValues,
} from "@/core/features/types";
import type { SSHHost, SSHHostData, TunnelConnection } from "@/types";
import { deviceWord } from "@/utils/device-word";
import { t as tr } from "@/i18n";

type Mode = "local" | "remote" | "dynamic";

export function tunnelsOf(value: HostFormValues): TunnelConnection[] {
  return Array.isArray(value.tunnels)
    ? (value.tunnels as TunnelConnection[])
    : [];
}

/** Other hosts a tunnel can point at, by the name it is resolved with. */
export function endpointOptions(hosts: SSHHost[]) {
  return hosts.map((h) => ({
    id: h.name || `${h.username}@${h.ip}`,
    label: h.name || h.ip,
  }));
}

export function newTunnel(endpointHost: string): TunnelConnection {
  return {
    mode: "local",
    sourcePort: 8080,
    endpointHost,
    endpointPort: 80,
    bindHost: "127.0.0.1",
    maxRetries: 3,
    retryInterval: 10,
    autoStart: false,
  } as TunnelConnection;
}

function HostTunnels({ value, onChange, context }: HostFormTabProps) {
  const tunnels = tunnelsOf(value);
  const options = useMemo(
    () => endpointOptions(context.otherHosts),
    [context.otherHosts],
  );
  const setAll = (next: TunnelConnection[]) => onChange({ tunnels: next });
  const patch = (idx: number, change: Partial<TunnelConnection>) =>
    setAll(tunnels.map((t, i) => (i === idx ? { ...t, ...change } : t)));
  const port = (v: string) => Number(digits(v)) || 0;

  return (
    <View className="gap-3">
      {tunnels.length === 0 ? (
        <Text className="text-normal text-fg-dim">
          {tr("tunnels.hostTunnelsSection.noTunnelsYetAddOne")}
        </Text>
      ) : null}

      {tunnels.map((tunnel, idx) => (
        <SectionCard
          key={idx}
          title={tr("tunnels.hostTunnelsSection.tunnel", { value: idx + 1 })}
          bodyClassName="gap-3 p-3"
          actions={
            <IconButton
              icon={TrashIcon}
              label={tr("tunnels.hostTunnelsSection.removeTunnel", {
                value: idx + 1,
              })}
              variant="danger"
              onPress={() => setAll(tunnels.filter((_, i) => i !== idx))}
            />
          }
        >
          <Field label={tr("tunnels.hostTunnelsSection.mode")}>
            <Segmented<Mode>
              value={(tunnel.mode ?? tunnel.tunnelType ?? "local") as Mode}
              onChange={(v) =>
                patch(idx, {
                  mode: v,
                  tunnelType: v === "remote" ? "remote" : "local",
                })
              }
              options={[
                {
                  value: "local",
                  label: tr("tunnels.hostTunnelsSection.local"),
                },
                {
                  value: "remote",
                  label: tr("tunnels.hostTunnelsSection.remote"),
                },
                {
                  value: "dynamic",
                  label: tr("tunnels.hostTunnelsSection.dynamic"),
                },
              ]}
            />
          </Field>
          <Field
            label={tr("tunnels.hostTunnelsSection.targetHost")}
            hint={tr("tunnels.hostTunnelsSection.onThisHostForTunnels", {
              deviceWord,
            })}
          >
            <Input
              value={tunnel.targetHost ?? ""}
              onChangeText={(v) => patch(idx, { targetHost: v })}
              placeholder="127.0.0.1"
              autoCapitalize="none"
              autoCorrect={false}
            />
          </Field>
          <Field label={tr("tunnels.hostTunnelsSection.bindHost")}>
            <Input
              value={tunnel.bindHost ?? ""}
              onChangeText={(v) => patch(idx, { bindHost: v })}
              placeholder="127.0.0.1"
              autoCapitalize="none"
              autoCorrect={false}
            />
          </Field>
          <Field label={tr("tunnels.hostTunnelsSection.endpointHost")}>
            {options.length > 0 ? (
              <Select<string>
                value={tunnel.endpointHost ?? ""}
                onChange={(v) => patch(idx, { endpointHost: v })}
                title={tr("tunnels.hostTunnelsSection.endpointHost")}
                options={options.map((o) => ({ value: o.id, label: o.label }))}
              />
            ) : (
              <Text className="text-normal text-fg-dim">
                {tr("tunnels.hostTunnelsSection.addAnotherHostFirstTunnels")}
              </Text>
            )}
          </Field>
          <FieldRow>
            <Field
              label={tr("tunnels.hostTunnelsSection.sourcePort")}
              className="flex-1"
            >
              <Input
                value={String(tunnel.sourcePort ?? "")}
                onChangeText={(v) => patch(idx, { sourcePort: port(v) })}
                keyboardType="number-pad"
                placeholder="8080"
              />
            </Field>
            <Field
              label={tr("tunnels.hostTunnelsSection.endpointPort")}
              className="flex-1"
            >
              <Input
                value={String(tunnel.endpointPort ?? "")}
                onChangeText={(v) => patch(idx, { endpointPort: port(v) })}
                keyboardType="number-pad"
                placeholder="80"
              />
            </Field>
          </FieldRow>
          <FieldRow>
            <Field
              label={tr("tunnels.hostTunnelsSection.maxRetries")}
              className="flex-1"
            >
              <Input
                value={String(tunnel.maxRetries ?? "")}
                onChangeText={(v) => patch(idx, { maxRetries: port(v) })}
                keyboardType="number-pad"
                placeholder="3"
              />
            </Field>
            <Field
              label={tr("tunnels.hostTunnelsSection.retryEveryS")}
              className="flex-1"
            >
              <Input
                value={String(tunnel.retryInterval ?? "")}
                onChangeText={(v) => patch(idx, { retryInterval: port(v) })}
                keyboardType="number-pad"
                placeholder="10"
              />
            </Field>
          </FieldRow>
          <SettingRow
            label={tr("tunnels.hostTunnelsSection.startOnItsOwn")}
            last
          >
            <Switch
              checked={!!tunnel.autoStart}
              onChange={(v) => patch(idx, { autoStart: v })}
            />
          </SettingRow>
        </SectionCard>
      ))}

      <Button
        variant="normal"
        icon={<PlusIcon />}
        onPress={() => setAll([...tunnels, newTunnel(options[0]?.id ?? "")])}
      >
        {tr("tunnels.hostTunnelsSection.addTunnel")}
      </Button>
    </View>
  );
}

export const hostTunnelsEditor: HostFormEditor = {
  read: (host) => ({ tunnels: host?.tunnelConnections ?? [] }),
  write: (value, payload: SSHHostData) => {
    payload.tunnelConnections = tunnelsOf(value);
  },
  validate: (value) => {
    const bad = tunnelsOf(value).findIndex(
      (t) =>
        !(Number(t.sourcePort) > 0 && Number(t.sourcePort) <= 65535) ||
        ((t.mode ?? "local") !== "dynamic" &&
          !(Number(t.endpointPort) > 0 && Number(t.endpointPort) <= 65535)),
    );
    return bad === -1
      ? null
      : tr("tunnels.hostTunnelsSection.tunnelNeedsPortsFrom1", {
          value: bad + 1,
        });
  },
  component: HostTunnels,
};
