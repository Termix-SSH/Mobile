import { useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, View } from "react-native";
import { useActiveAccount } from "@/core/accounts";
import { useRepositories } from "@/core/data/hooks";
import { useTerminalCustomization } from "@/contexts/TerminalCustomizationContext";
import type { Snippet, SSHHost } from "@/types";
import { isSshActive } from "@/utils/hosts";
import {
  Button,
  Field,
  Input,
  ListRow,
  PickField,
  Sheet,
  SheetBody,
  Text,
  useConfirm,
} from "@/ui";
import { MONO_FONT } from "@/constants/fonts";
import { HostPicker } from "./HostPicker";
import { inputsOf } from "./run";
import { accountBackend, runOnHosts, type HostRunResult } from "./run-hosts";
import { targetHosts } from "./targets";
import { t as tr } from "@/i18n";

const RESULTS = 320;

const preview = (text: string) => {
  const lines = text.trim().split("\n");
  const shown = lines.slice(0, 6).join("\n");
  return lines.length > 6 ? `${shown}\n...` : shown;
};

/** Runs a snippet on several hosts without a terminal and shows each result. */
export function RunOnHostsSheet({
  snippet,
  onClose,
}: {
  snippet: Snippet | null;
  onClose: () => void;
}) {
  const repos = useRepositories();
  const account = useActiveAccount();
  const confirm = useConfirm();
  const { config } = useTerminalCustomization();
  const [hosts, setHosts] = useState<SSHHost[]>([]);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [values, setValues] = useState<Record<string, string>>({});
  const [results, setResults] = useState<HostRunResult[]>([]);
  const [running, setRunning] = useState(false);
  const [picking, setPicking] = useState(false);
  // Results of a run that was closed are not for the next one.
  const runId = useRef(0);
  const inputs = useMemo(() => (snippet ? inputsOf(snippet) : []), [snippet]);

  useEffect(() => {
    if (!snippet) return;
    runId.current += 1;
    setRunning(false);
    setResults([]);
    setValues({});
    let live = true;
    repos.hosts
      .list()
      .then((list) => {
        if (!live) return;
        const usable = list.filter((h) => isSshActive(h) && !h.shared);
        setHosts(usable);
        setSelected(
          new Set(targetHosts(snippet, usable, account.kind).map((h) => h.id)),
        );
      })
      .catch(() => live && setHosts([]));
    return () => {
      live = false;
    };
  }, [snippet, repos, account.kind]);

  const chosen = hosts.filter((h) => selected.has(h.id));

  const run = async () => {
    if (!snippet || chosen.length === 0) return;
    if (config.confirmSnippetRun) {
      const ok = await confirm({
        title: tr("snippets.runOnHostsSheet.runOn", {
          name: snippet.name,
          count: chosen.length,
        }),
        confirmLabel: tr("snippets.runOnHostsSheet.run"),
        destructive: false,
      });
      if (!ok) return;
    }
    const id = ++runId.current;
    setRunning(true);
    setResults([]);
    try {
      await runOnHosts(accountBackend(account.id), snippet, chosen, {
        inputValues: values,
        onResult: (r) => {
          if (id === runId.current) setResults((prev) => [...prev, r]);
        },
      });
    } finally {
      if (id === runId.current) setRunning(false);
    }
  };

  const failed = results.filter((r) => !r.ok).length;

  return (
    <>
      <Sheet
        scroll
        visible={snippet !== null && !picking}
        onClose={running ? () => {} : onClose}
        title={
          snippet
            ? tr("snippets.runOnHostsSheet.run2", { name: snippet.name })
            : tr("snippets.runOnHostsSheet.run")
        }
        description={tr("snippets.runOnHostsSheet.runsOverSshOnEach")}
        footer={
          <View className="flex-row gap-2">
            <Button variant="normal" className="flex-1" onPress={onClose}>
              {tr("snippets.runOnHostsSheet.close")}
            </Button>
            <Button
              className="flex-1"
              loading={running}
              disabled={chosen.length === 0}
              onPress={() => void run()}
            >
              {tr("snippets.runOnHostsSheet.run")}
            </Button>
          </View>
        }
      >
        <SheetBody>
          <Field label={tr("snippets.runOnHostsSheet.hosts")}>
            <PickField
              value={
                chosen.length
                  ? tr("snippets.runOnHostsSheet.hostsPicked", {
                      count: chosen.length,
                    })
                  : undefined
              }
              placeholder={tr("snippets.runOnHostsSheet.pickHosts")}
              onPress={() => setPicking(true)}
            />
          </Field>
          {inputs.map((input) => (
            <Field key={input.key} label={input.label}>
              <Input
                autoCapitalize="none"
                autoCorrect={false}
                value={values[input.key] ?? ""}
                onChangeText={(t) =>
                  setValues((v) => ({ ...v, [input.key]: t }))
                }
              />
            </Field>
          ))}
          {results.length > 0 ? (
            <View>
              <Text weight="strong" className="text-normal">
                {tr("snippets.runOnHostsSheet.workedFailed", {
                  value: results.length - failed,
                  failed,
                })}
              </Text>
              <ScrollView nestedScrollEnabled style={{ maxHeight: RESULTS }}>
                {results.map((r) => (
                  <ListRow
                    key={r.host.id}
                    title={r.host.name || r.host.ip}
                    meta={
                      r.via
                        ? r.via === "phone"
                          ? tr("snippets.runOnHostsSheet.phone")
                          : tr("snippets.runOnHostsSheet.server")
                        : undefined
                    }
                    tone={r.ok ? "ok" : "error"}
                  >
                    {r.output.trim() ? (
                      <Text
                        className="text-small text-fg-dim"
                        style={{ fontFamily: MONO_FONT }}
                      >
                        {preview(r.output)}
                      </Text>
                    ) : null}
                    {r.error ? (
                      <Text className="text-small text-error">
                        {preview(r.error)}
                      </Text>
                    ) : null}
                  </ListRow>
                ))}
              </ScrollView>
            </View>
          ) : null}
        </SheetBody>
      </Sheet>
      <HostPicker
        visible={picking}
        title={tr("snippets.runOnHostsSheet.runOn2")}
        hosts={hosts}
        selected={selected}
        onChange={setSelected}
        onClose={() => setPicking(false)}
      />
    </>
  );
}
