import { useCallback, useMemo, useState } from "react";
import { RefreshControl, ScrollView } from "react-native";
import { GearIcon, LogIcon, PlayIcon, SquareIcon, SyncIcon } from "@/ui/icons";
import { useExecTarget, usePoll, type ExecRunner } from "@/core/exec";
import { useThemeColor } from "@/contexts/ThemeContext";
import { ExecGate, SessionFrame } from "@/screens/sessions/shared";
import type { SSHHost } from "@/types";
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
} from "@/ui";
import { Spinner } from "@/ui/Spinner";
import { useBottomInset } from "@/ui/bottom-inset";
import { SPACE } from "@/constants/tokens";
import { stateTone } from "./state";
import { useUnitActions } from "./useUnitActions";
import { createLocalServicesBackend } from "./backend/local";
import type {
  HostServices,
  ServicesBackend,
  UnitSummary,
} from "./backend/types";
import { JournalView } from "./JournalView";
import { UnitDetailView } from "./UnitDetailView";
import { deviceWord } from "@/utils/device-word";
import { t } from "@/i18n";
import { toUserMessage } from "@/core/errors";

type Section = "services" | "journal";
type Filter = "all" | "running" | "failed";

/** systemd services and the journal for a host. */
export function Services({
  host,
  isVisible,
}: {
  host: SSHHost;
  isVisible: boolean;
}) {
  const { target, retry, switchOrigin } = useExecTarget(
    host,
    "services",
    isVisible,
  );
  if (!isVisible) return null;
  return (
    <ExecGate
      target={target}
      onRetry={() => void retry()}
      onSwitch={switchOrigin}
      local={(runner) => <LocalServices host={host} runner={runner} />}
    />
  );
}

function LocalServices({
  host,
  runner,
}: {
  host: SSHHost;
  runner: ExecRunner;
}) {
  const backend = useMemo(() => createLocalServicesBackend(runner), [runner]);
  return <ServicesView host={host} backend={backend} />;
}

export function ServicesView({
  host,
  backend,
}: {
  host: SSHHost;
  backend: ServicesBackend;
}) {
  const color = useThemeColor();
  const bottom = useBottomInset();
  const [section, setSection] = useState<Section>("services");
  const [status, setStatus] = useState<HostServices | null>(null);
  const [units, setUnits] = useState<UnitSummary[] | null>(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [open, setOpen] = useState<string | null>(null);
  const [journalUnit, setJournalUnit] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const s = status ?? (await backend.status(signal));
        if (!status) setStatus(s);
        if (s.init === "none") return;
        setUnits(await backend.units("service", signal));
        setError("");
      } catch (e) {
        if (!signal?.aborted)
          setError(toUserMessage(e, t("services.couldNotReadServices")));
      }
    },
    [backend, status],
  );
  usePoll(load, {
    intervalMs: 10_000,
    enabled: section === "services" && !open,
  });

  const refresh = async () => {
    setRefreshing(true);
    try {
      setStatus(null);
      const s = await backend.status();
      setStatus(s);
      if (s.init !== "none") setUnits(await backend.units("service"));
    } catch (e) {
      setError(toUserMessage(e, t("services.couldNotReadServices")));
    } finally {
      setRefreshing(false);
    }
  };

  const { busy, run } = useUnitActions(backend, load);
  const showJournal = (unit: string) => {
    setOpen(null);
    setJournalUnit(unit);
    setSection("journal");
  };

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (units ?? []).filter((u) => {
      if (filter === "running" && u.active !== "active") return false;
      if (filter === "failed" && u.active !== "failed") return false;
      return (
        !q ||
        u.name.toLowerCase().includes(q) ||
        u.description.toLowerCase().includes(q)
      );
    });
  }, [units, query, filter]);

  if (open) {
    return (
      <UnitDetailView
        backend={backend}
        name={open}
        onBack={() => setOpen(null)}
        onJournal={showJournal}
      />
    );
  }

  const failed = units?.filter((u) => u.active === "failed").length ?? 0;
  const noInit = status?.init === "none";
  const frame =
    error && !units
      ? "error"
      : noInit
        ? "empty"
        : section === "services" && !units
          ? "loading"
          : section === "services" && shown.length === 0
            ? "empty"
            : "ready";

  const where = ` | ${t("common.thisDeviceLower", { deviceWord })}`;
  const subtitle = status
    ? `${status.init === "none" ? t("services.title") : `${status.init} ${status.version}`.trim()}${failed ? ` | ${t("services.failedCount", { count: failed })}` : ""}${where}`
    : t("services.services2", { where });

  return (
    <SessionFrame
      title={host.name}
      subtitle={subtitle}
      status={frame}
      loadingLabel={t("services.readingServices")}
      errorMessage={error}
      onRetry={error ? () => void refresh() : undefined}
      emptyMessage={
        noInit
          ? t("services.thisHostHasNoSystemd")
          : units?.length
            ? t("services.noServicesMatch")
            : t("services.noServicesFound")
      }
      emptyIcon={GearIcon}
      toolbar={
        noInit ? undefined : (
          <>
            <Tabs<Section>
              value={section}
              onChange={(s) => {
                if (s === "journal") setJournalUnit(null);
                setSection(s);
              }}
              options={[
                { id: "services", label: t("services.services") },
                { id: "journal", label: t("services.journal") },
              ]}
            />
            {section === "services" ? (
              <>
                <ActionRow fit>
                  <Button
                    variant="normal"
                    icon={<SyncIcon />}
                    loading={refreshing}
                    onPress={() => void refresh()}
                  >
                    {t("services.refresh")}
                  </Button>
                  <SearchBox
                    value={query}
                    onChangeText={setQuery}
                    placeholder={t("services.searchServices")}
                    containerClassName="min-w-0 flex-1"
                  />
                </ActionRow>
                <ActionRow fit>
                  <Segmented<Filter>
                    value={filter}
                    onChange={setFilter}
                    accessibilityLabel={t("services.filter")}
                    className="flex-1"
                    options={[
                      { value: "all", label: t("services.all") },
                      { value: "running", label: t("services.running") },
                      {
                        value: "failed",
                        label: failed
                          ? t("services.failed", { failed })
                          : t("services.failed2"),
                      },
                    ]}
                  />
                </ActionRow>
              </>
            ) : null}
          </>
        )
      }
    >
      {section === "journal" ? (
        <JournalView
          key={journalUnit ?? "all"}
          backend={backend}
          unit={journalUnit}
          journal={status?.journal !== false}
        />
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
            <ListGroup count={shown.length}>{t("services.services")}</ListGroup>
            {shown.map((u) => (
              <ListRow
                key={u.name}
                title={u.name.replace(/\.service$/, "")}
                meta={u.description || undefined}
                tone={
                  u.active === "active"
                    ? "ok"
                    : stateTone(u.active) === "error"
                      ? "error"
                      : "off"
                }
                trailing={
                  busy?.name === u.name ? (
                    <Spinner size="small" />
                  ) : (
                    <Badge variant={stateTone(u.active)}>
                      {u.active === "active" ? u.sub : u.active}
                    </Badge>
                  )
                }
                menu={[
                  u.active === "active"
                    ? {
                        id: "stop",
                        icon: SquareIcon,
                        label: t("services.unitDetailView.stop"),
                        onPress: () => void run(u.name, "stop"),
                      }
                    : {
                        id: "start",
                        icon: PlayIcon,
                        label: t("services.unitDetailView.start"),
                        onPress: () => void run(u.name, "start"),
                      },
                  {
                    id: "restart",
                    icon: SyncIcon,
                    label: t("services.unitDetailView.restart"),
                    onPress: () => void run(u.name, "restart"),
                  },
                  {
                    id: "journal",
                    icon: LogIcon,
                    label: t("services.unitDetailView.journal"),
                    onPress: () => showJournal(u.name),
                  },
                ]}
                onPress={() => setOpen(u.name)}
              />
            ))}
          </List>
        </ScrollView>
      )}
    </SessionFrame>
  );
}
