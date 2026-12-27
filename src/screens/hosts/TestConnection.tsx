import { useCallback, useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { CheckCircleIcon, XCircleIcon } from "@/ui/icons";
import { Card, Text, useConfirm } from "@/ui";
import { useThemeColor } from "@/contexts/ThemeContext";
import { useRepositories } from "@/core/data/hooks";
import { failureTitle } from "@/core/transport/errors";
import {
  testOnDevice,
  type TestResult,
  type TestTarget,
} from "@/core/transport/test";
import { t } from "@/i18n";

type Outcome = TestResult | { ok: false; text: string };

/**
 * Runs a test login. `getTarget` builds it from the form, or returns a message
 * when the form isn't ready. Running it again while it runs stops it.
 */
export function useConnectionTest(
  getTarget: () => Promise<TestTarget | string>,
) {
  const confirm = useConfirm();
  const repos = useRepositories();
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<Outcome>();
  const abort = useRef<AbortController | null>(null);

  useEffect(() => () => abort.current?.abort(), []);

  /** Stops a running test and forgets the last result. */
  const reset = useCallback(() => {
    abort.current?.abort();
    abort.current = null;
    setRunning(false);
    setResult(undefined);
  }, []);

  const run = useCallback(async () => {
    if (abort.current) {
      abort.current.abort();
      return;
    }
    const controller = new AbortController();
    abort.current = controller;
    setResult(undefined);
    setRunning(true);
    try {
      const target = await getTarget();
      if (controller.signal.aborted) return;
      if (typeof target === "string") {
        setResult({ ok: false, text: target });
        return;
      }
      const outcome = await testOnDevice(repos.connect, target, {
        signal: controller.signal,
        askHostKey: (scenario, data) =>
          confirm({
            title:
              scenario === "changed"
                ? t("hosts.testConnection.thisHostSKeyChanged")
                : t("hosts.testConnection.trustThisHost"),
            description: `${data.ip}:${data.port}\n${data.keyType} ${data.fingerprint}`,
            confirmLabel: t("hosts.testConnection.trust"),
            destructive: scenario === "changed",
          }),
      });
      if (!controller.signal.aborted) setResult(outcome);
    } finally {
      if (abort.current === controller) {
        abort.current = null;
        setRunning(false);
      }
    }
  }, [getTarget, repos.connect, confirm]);

  return { running, result, run, reset };
}

export type ConnectionTest = ReturnType<typeof useConnectionTest>;

/** One line for a form's header, or null when nothing was tested yet. */
export function testStatus(test: ConnectionTest): string | null {
  if (test.running) return t("hosts.testConnection.connecting");
  const result = test.result;
  if (!result) return null;
  if ("text" in result) return result.text;
  return result.ok ? result.message : failureTitle(result.failure.stage);
}

/** What the last test found, with the hint for a failure. */
export function TestResultView({ test }: { test: ConnectionTest }) {
  const color = useThemeColor();
  const result = test.result;
  if (!result) return null;
  return (
    <Card>
      <View className="flex-row gap-2 p-3" accessibilityLiveRegion="polite">
        {result.ok ? (
          <CheckCircleIcon color={color("ok")} />
        ) : (
          <XCircleIcon color={color("error")} />
        )}
        <View className="min-w-0 flex-1 gap-1">
          {"text" in result ? (
            <Text className="text-small">{result.text}</Text>
          ) : result.ok ? (
            <>
              <Text weight="strong" className="text-small">
                {result.message}
              </Text>
              <Text className="font-mono text-small text-fg-dim">
                {result.fingerprint}
              </Text>
            </>
          ) : (
            <>
              <Text weight="strong" className="text-small">
                {failureTitle(result.failure.stage)}
              </Text>
              <Text className="text-small text-fg-dim">
                {result.failure.message}
              </Text>
              <Text className="text-small text-fg-dim">
                {result.failure.hint}
              </Text>
            </>
          )}
        </View>
      </View>
    </Card>
  );
}
