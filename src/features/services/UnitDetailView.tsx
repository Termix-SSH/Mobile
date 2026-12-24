import { useCallback, useState } from "react";
import { ScreenHeader } from "@/components/Screen";
import { ScrollView } from "react-native";
import { PlayIcon, SyncIcon, LogIcon, SquareIcon } from "@/ui/icons";
import { MONO_FONT } from "@/constants/fonts";
import { usePoll } from "@/core/exec";
import {
  ActionRow,
  Badge,
  Button,
  DetailRow,
  EmptyState,
  LoadingState,
  SectionCard,
  Surface,
  Text,
} from "@/ui";
import { useBottomInset } from "@/ui/bottom-inset";
import { SPACE } from "@/constants/tokens";
import type { ServicesBackend, UnitDetail } from "./backend/types";
import { stateTone } from "./state";
import { useUnitActions } from "./useUnitActions";
import { t } from "@/i18n";
import { toUserMessage } from "@/core/errors";

const SHOWN_PROPS: [string, string][] = [
  ["Description", t("services.unitDetailView.description")],
  ["UnitFileState", t("services.unitDetailView.startsAtBoot")],
  ["MainPID", t("services.unitDetailView.mainPid")],
  ["MemoryCurrent", t("services.unitDetailView.memory")],
  ["ActiveEnterTimestamp", t("services.unitDetailView.activeSince")],
  ["NRestarts", t("services.unitDetailView.restarts")],
  ["FragmentPath", t("services.unitDetailView.unitFile")],
];

/** systemd prints bytes; "[not set]" and huge sentinels mean nothing. */
export function propValue(key: string, raw: string | undefined): string | null {
  if (
    !raw ||
    raw === t("services.unitDetailView.notSet") ||
    (raw === "0" && key === "MainPID")
  )
    return null;
  if (key === "MemoryCurrent") {
    const n = Number(raw);
    if (!Number.isFinite(n) || n > 2 ** 60) return null;
    return n >= 1 << 30
      ? `${(n / (1 << 30)).toFixed(1)} GB`
      : `${(n / (1 << 20)).toFixed(1)} MB`;
  }
  return raw;
}

export function UnitDetailView({
  backend,
  name,
  onBack,
  onJournal,
}: {
  backend: ServicesBackend;
  name: string;
  onBack: () => void;
  onJournal: (unit: string) => void;
}) {
  const bottom = useBottomInset();
  const [detail, setDetail] = useState<UnitDetail | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(
    async (signal?: AbortSignal) => {
      try {
        setDetail(await backend.unit(name, signal));
        setError("");
      } catch (e) {
        if (!signal?.aborted)
          setError(
            toUserMessage(
              e,
              t("services.unitDetailView.couldNotReadTheService"),
            ),
          );
      }
    },
    [backend, name],
  );
  usePoll(load, { intervalMs: 5000 });

  const { busy, run } = useUnitActions(backend, load);

  const active = detail?.props.ActiveState ?? "";
  return (
    <Surface className="flex-1">
      <ScreenHeader
        title={name}
        onBack={onBack}
        status={
          active ? (
            <Badge variant={stateTone(active)}>
              {active === "active" ? detail?.props.SubState || active : active}
            </Badge>
          ) : undefined
        }
      />

      <ActionRow>
        {active === "active" ? (
          <Button
            variant="normal"
            icon={<SquareIcon />}
            loading={busy?.action === "stop"}
            disabled={!!busy}
            onPress={() => void run(name, "stop")}
          >
            {t("services.unitDetailView.stop")}
          </Button>
        ) : (
          <Button
            icon={<PlayIcon />}
            loading={busy?.action === "start"}
            disabled={!!busy}
            onPress={() => void run(name, "start")}
          >
            {t("services.unitDetailView.start")}
          </Button>
        )}
        <Button
          variant="normal"
          icon={<SyncIcon />}
          loading={busy?.action === "restart"}
          disabled={!!busy}
          onPress={() => void run(name, "restart")}
        >
          {t("services.unitDetailView.restart")}
        </Button>
        <Button
          variant="ghost"
          icon={<LogIcon />}
          onPress={() => onJournal(name)}
        >
          {t("services.unitDetailView.journal")}
        </Button>
      </ActionRow>

      {error && !detail ? (
        <EmptyState className="flex-1" title={error} />
      ) : !detail ? (
        <LoadingState className="flex-1" />
      ) : (
        <ScrollView
          contentContainerClassName="gap-3 p-3"
          contentContainerStyle={{ paddingBottom: bottom + SPACE[3] }}
        >
          <SectionCard title={t("services.unitDetailView.details")}>
            {SHOWN_PROPS.map(([key, label]) => {
              const value = propValue(key, detail.props[key]);
              if (!value) return null;
              return <DetailRow key={key} label={label} value={value} />;
            })}
          </SectionCard>
          {detail.status ? (
            <SectionCard
              title={t("services.unitDetailView.status")}
              bodyClassName="p-3"
            >
              <Text
                selectable
                className="text-small text-fg-dim"
                style={{ fontFamily: MONO_FONT }}
              >
                {detail.status}
              </Text>
            </SectionCard>
          ) : null}
        </ScrollView>
      )}
    </Surface>
  );
}
