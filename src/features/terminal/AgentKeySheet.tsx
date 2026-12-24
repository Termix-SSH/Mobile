import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { Button, Label, Sheet, SheetBody, SheetRow, Text } from "@/ui";
import type {
  AgentSignAnswer,
  AgentSignQuestion,
} from "@/core/transport/types";
import { showToast } from "@/utils/toast";
import { t } from "@/i18n";

function usedFor(purpose: AgentSignQuestion["purpose"]): string {
  if (purpose.kind === "login") {
    return t("terminal.agentKeySheet.login", { username: purpose.username });
  }
  if (purpose.kind === "data") {
    return t("terminal.agentKeySheet.data", { namespace: purpose.namespace });
  }
  return t("terminal.agentKeySheet.unknown");
}

/** Asks before a server uses the SSH key you forwarded to it. Closing it refuses. */
export function AgentKeySheet({
  question,
  hostName,
  isVisible,
  onAnswer,
}: {
  question: AgentSignQuestion | null;
  hostName: string;
  isVisible: boolean;
  onAnswer: (id: string, answer: AgentSignAnswer) => void;
}) {
  const id = question?.id;
  const seconds = question?.seconds ?? 0;
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    if (!id) return;
    const end = Date.now() + seconds * 1000;
    const tick = () =>
      setLeft(Math.max(0, Math.ceil((end - Date.now()) / 1000)));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [id, seconds]);

  // Another tab is in front, so say where the question waits.
  const told = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!id || isVisible || told.current === id) return;
    told.current = id;
    showToast.info(t("terminal.agentKeySheet.waiting", { host: hostName }));
  }, [id, isVisible, hostName]);

  const answer = (value: AgentSignAnswer) => {
    if (id) onAnswer(id, value);
  };
  const purpose = question?.purpose;
  const hostKey = purpose?.kind === "login" ? purpose.hostKey : undefined;

  return (
    <Sheet
      visible={question !== null && isVisible}
      onClose={() => answer("refuse")}
      scroll
      title={t("terminal.agentKeySheet.title")}
      description={t("terminal.agentKeySheet.description", { host: hostName })}
      footer={
        <Button
          variant="normal"
          className="flex-1"
          onPress={() => answer("refuse")}
        >
          {t("terminal.agentKeySheet.refuse")}
        </Button>
      }
    >
      <SheetBody>
        <View className="gap-1">
          <Label>{t("terminal.agentKeySheet.key")}</Label>
          {question?.keyName ? <Text>{question.keyName}</Text> : null}
          <Text className="font-mono text-small text-fg-dim" selectable>
            {question?.fingerprint}
          </Text>
        </View>
        <View className="gap-1">
          <Label>{t("terminal.agentKeySheet.usedFor")}</Label>
          {purpose ? <Text>{usedFor(purpose)}</Text> : null}
          {hostKey ? (
            <Text className="font-mono text-small text-fg-dim" selectable>
              {t("terminal.agentKeySheet.hostKey", { key: hostKey })}
            </Text>
          ) : null}
        </View>
        <Text className="text-small text-fg-dim">
          {t("terminal.agentKeySheet.timeout", { count: left })}
        </Text>
      </SheetBody>
      <SheetRow
        label={t("terminal.agentKeySheet.once")}
        onPress={() => answer("once")}
      />
      <SheetRow
        label={t("terminal.agentKeySheet.session")}
        description={t("terminal.agentKeySheet.sessionHint")}
        onPress={() => answer("session")}
      />
    </Sheet>
  );
}
