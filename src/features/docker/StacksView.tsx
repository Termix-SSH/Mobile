import { useCallback, useState } from "react";
import { ScreenHeader } from "@/components/Screen";
import { ScrollView, View } from "react-native";
import { StackIcon } from "@/ui/icons";
import { MONO_FONT } from "@/constants/fonts";
import { usePoll } from "@/core/exec";
import {
  Badge,
  EmptyState,
  List,
  ListRow,
  LoadingState,
  SectionCard,
  Text,
} from "@/ui";
import type { DockerBackend, StackSummary, StackDetail } from "./backend/types";
import { t } from "@/i18n";

const STATE_LABEL: Record<StackSummary["state"], string> = {
  running: t("docker.stacksView.running"),
  partial: t("docker.stacksView.partlyUp"),
  stopped: t("docker.stacksView.stopped"),
  paused: t("docker.stacksView.paused"),
  "not-deployed": t("docker.stacksView.notDeployed"),
};

const STATE_TONE: Partial<Record<StackSummary["state"], "ok" | "warn">> = {
  running: "ok",
  partial: "warn",
  paused: "warn",
};

const errorText = (e: unknown) => {
  const message = e instanceof Error ? e.message : "";
  if (/403|forbidden|turned off|disabled/i.test(message)) {
    return t("docker.stacksView.stacksAreTurnedOffOn");
  }
  return message || t("docker.stacksView.couldNotLoadStacks");
};

/** Compose stacks on the host. Read only for now. */
export function StacksView({ backend }: { backend: DockerBackend }) {
  const [stacks, setStacks] = useState<StackSummary[] | null>(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<StackSummary | null>(null);

  const load = useCallback(
    async (signal: AbortSignal) => {
      try {
        setStacks(await backend.stacks(signal));
        setError("");
      } catch (e) {
        if (!signal.aborted) setError(errorText(e));
      }
    },
    [backend],
  );
  usePoll(load, { intervalMs: 10_000, enabled: !open });

  if (open) {
    return (
      <StackScreen
        backend={backend}
        stack={open}
        onBack={() => setOpen(null)}
      />
    );
  }
  if (error) {
    return (
      <EmptyState
        icon={StackIcon}
        title={t("docker.stacksView.noStacks")}
        hint={error}
      />
    );
  }
  if (!stacks) return <LoadingState className="flex-1" />;
  if (stacks.length === 0) {
    return (
      <EmptyState
        icon={StackIcon}
        title={t("docker.stacksView.noStacks")}
        hint={t("docker.stacksView.composeProjectsOnThisHost")}
      />
    );
  }
  return (
    <ScrollView contentContainerClassName="p-3">
      <List>
        {stacks.map((s) => (
          <ListRow
            key={s.name}
            title={s.name}
            meta={t("docker.stacksView.ofRunning", {
              running: s.running,
              total: s.total,
            })}
            tone={STATE_TONE[s.state] ?? "off"}
            trailing={
              <Badge variant={STATE_TONE[s.state] ?? "neutral"}>
                {STATE_LABEL[s.state] ?? s.state}
              </Badge>
            }
            onPress={() => setOpen(s)}
          />
        ))}
      </List>
    </ScrollView>
  );
}

function StackScreen({
  backend,
  stack,
  onBack,
}: {
  backend: DockerBackend;
  stack: StackSummary;
  onBack: () => void;
}) {
  const [detail, setDetail] = useState<StackDetail | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      setDetail(await backend.stack(stack));
      setError("");
    } catch (e) {
      setError(errorText(e));
    }
  }, [backend, stack]);
  usePoll(load, { intervalMs: 10_000 });

  return (
    <View className="flex-1">
      <ScreenHeader title={stack.name} onBack={onBack} />
      {error ? (
        <EmptyState
          icon={StackIcon}
          title={t("docker.stacksView.couldNotLoadTheStack")}
          hint={error}
        />
      ) : !detail ? (
        <LoadingState className="flex-1" />
      ) : (
        <ScrollView contentContainerClassName="gap-3 p-3">
          <SectionCard
            title={t("docker.stacksView.services")}
            bodyClassName="px-3"
          >
            {detail.services.length === 0 ? (
              <Text className="py-2 text-normal text-fg-dim">
                {t("docker.stacksView.nothingIsRunning")}
              </Text>
            ) : (
              detail.services.map((s) => (
                <ListRow
                  key={s.name || s.service}
                  title={s.service}
                  meta={[s.image, s.ports].filter(Boolean).join(" | ")}
                  trailing={
                    <Badge variant={s.state === "running" ? "ok" : "neutral"}>
                      {s.health || s.state}
                    </Badge>
                  }
                />
              ))
            )}
          </SectionCard>
          {detail.compose !== null ? (
            <SectionCard
              title={detail.composeFile ?? t("docker.stacksView.composeFile")}
              bodyClassName="p-3"
            >
              <Text
                selectable
                className="text-small text-fg-dim"
                style={{ fontFamily: MONO_FONT }}
              >
                {detail.compose}
              </Text>
            </SectionCard>
          ) : null}
        </ScrollView>
      )}
    </View>
  );
}
