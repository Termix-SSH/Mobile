import { useCallback, useState } from "react";
import { View } from "react-native";
import { Button, FormRow, Input, Sheet, SheetBody, useConfirm } from "@/ui";
import { useTerminalCustomization } from "@/contexts/TerminalCustomizationContext";
import type { TerminalInputHandle } from "@/core/features/types";
import type { Snippet, SSHHost } from "@/types";
import { showToast } from "@/utils/toast";
import {
  hostContext,
  inputsOf,
  resolveSnippet,
  sendToTerminal,
  snippetMode,
  type SnippetMode,
} from "./run";
import type { SnippetInput } from "./variables";
import { t as tr } from "@/i18n";

interface Pending {
  snippet: Snippet;
  mode: SnippetMode;
  inputs: SnippetInput[];
}

/**
 * Runs or inserts snippets into a terminal: asks for $INPUT_n values and,
 * when the user turned it on, confirms before running. Render `sheet`.
 */
export function useSnippetRunner(
  getTerminal: () => TerminalInputHandle | null | undefined,
  host?: SSHHost | null,
  /** Called once there is nothing left to ask in here, before it sends. */
  onSend?: () => void,
) {
  const confirm = useConfirm();
  const { config } = useTerminalCustomization();
  const [pending, setPending] = useState<Pending | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const confirmRun = !!config.confirmSnippetRun;

  const send = useCallback(
    async (
      snippet: Snippet,
      mode: SnippetMode,
      inputValues: Record<string, string> = {},
    ) => {
      onSend?.();
      if (mode === "run" && confirmRun) {
        const ok = await confirm({
          title: tr("snippets.useSnippetRunner.run", { name: snippet.name }),
          confirmLabel: tr("snippets.useSnippetRunner.run2"),
          destructive: false,
        });
        if (!ok) return;
      }
      const text = resolveSnippet(snippet, hostContext(host), inputValues);
      if (!sendToTerminal(getTerminal(), text, mode)) {
        showToast.error(tr("snippets.useSnippetRunner.noTerminalIsOpen"));
      }
    },
    [confirm, confirmRun, getTerminal, host, onSend],
  );

  const start = useCallback(
    (snippet: Snippet, mode: SnippetMode = snippetMode(snippet)) => {
      const inputs = inputsOf(snippet);
      if (inputs.length === 0) {
        void send(snippet, mode);
        return;
      }
      setValues({});
      setPending({ snippet, mode, inputs });
    },
    [send],
  );

  const close = () => setPending(null);
  const submit = () => {
    if (!pending) return;
    const { snippet, mode } = pending;
    const filled = { ...values };
    setPending(null);
    void send(snippet, mode, filled);
  };

  const sheet = (
    <Sheet
      visible={pending !== null}
      onClose={close}
      title={pending?.snippet.name}
      description={tr("snippets.useSnippetRunner.fillInTheValuesFor")}
      footer={
        <View className="flex-row gap-2">
          <Button variant="normal" className="flex-1" onPress={close}>
            {tr("snippets.useSnippetRunner.cancel")}
          </Button>
          <Button className="flex-1" onPress={submit}>
            {pending?.mode === "insert"
              ? tr("snippets.useSnippetRunner.insert")
              : tr("snippets.useSnippetRunner.run2")}
          </Button>
        </View>
      }
    >
      <SheetBody>
        {pending?.inputs.map((input, i) => (
          <FormRow key={input.key} stacked label={input.label}>
            <Input
              autoFocus={i === 0}
              autoCapitalize="none"
              autoCorrect={false}
              value={values[input.key] ?? ""}
              onChangeText={(t) => setValues((v) => ({ ...v, [input.key]: t }))}
              onSubmitEditing={
                i === pending.inputs.length - 1 ? submit : undefined
              }
            />
          </FormRow>
        ))}
      </SheetBody>
    </Sheet>
  );

  return { start, sheet };
}
