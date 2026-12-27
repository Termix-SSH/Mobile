import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, ScrollView, View } from "react-native";
import { LogIcon } from "@/ui/icons";
import { MONO_FONT } from "@/constants/fonts";
import {
  ActionRow,
  Button,
  EmptyState,
  LoadingState,
  Notice,
  Segmented,
  Text,
} from "@/ui";
import { useBottomInset } from "@/ui/bottom-inset";
import { SPACE } from "@/constants/tokens";
import type { Follow, JournalEntry, ServicesBackend } from "./backend/types";
import { useLatest } from "@/utils/use-latest";
import { t } from "@/i18n";
import { toUserMessage } from "@/core/errors";

type Level = "all" | "warnings" | "errors";
const PRIORITY: Record<Level, number | undefined> = {
  all: undefined,
  warnings: 4,
  errors: 3,
};
const LINES = 300;
/** Lines kept while following, so a chatty unit can't fill the memory. */
export const FOLLOW_KEEP = 1000;

export function timeOf(ms: number): string {
  if (!ms) return "";
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/** Recent journal lines, with live follow that stops when the app leaves. */
export function JournalView({
  backend,
  unit,
  journal,
}: {
  backend: ServicesBackend;
  unit: string | null;
  journal: boolean;
}) {
  const bottom = useBottomInset();
  const [level, setLevel] = useState<Level>("all");
  const [entries, setEntries] = useState<JournalEntry[] | null>(null);
  const [error, setError] = useState("");
  const [following, setFollowing] = useState(false);
  const followRef = useRef<Follow | null>(null);
  const scrollRef = useRef<ScrollView>(null);
  const units = unit ? [unit] : [];

  const begin = useLatest();
  const load = useCallback(async () => {
    const live = begin();
    setEntries(null);
    setError("");
    try {
      const read = await backend.journal({
        units,
        priority: PRIORITY[level],
        lines: LINES,
      });
      if (live()) setEntries(read);
    } catch (e) {
      if (!live()) return;
      setError(
        toUserMessage(e, t("services.journalView.couldNotReadTheJournal")),
      );
      setEntries([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [backend, unit, level]);

  useEffect(() => {
    if (journal) void load();
  }, [load, journal]);

  const stop = useCallback(() => {
    followRef.current?.stop();
    followRef.current = null;
    setFollowing(false);
  }, []);

  const start = () => {
    stop();
    setFollowing(true);
    followRef.current = backend.follow(
      { units, priority: PRIORITY[level] },
      (more) =>
        setEntries((prev) => [...(prev ?? []), ...more].slice(-FOLLOW_KEEP)),
      (err) => {
        followRef.current = null;
        setFollowing(false);
        if (err) setError(err);
      },
    );
  };

  // Following holds a channel open on the host, so it ends with the screen or the app.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "background") stop();
    });
    return () => {
      sub.remove();
      stop();
    };
  }, [stop]);

  useEffect(() => stop(), [level, stop]);

  if (!journal) {
    return (
      <EmptyState
        icon={LogIcon}
        title={t("services.journalView.noJournal")}
        hint={t("services.journalView.thisHostDoesNotKeep")}
      />
    );
  }

  return (
    <View className="flex-1">
      <ActionRow fit>
        <Button
          variant={following ? "normal" : "primary"}
          onPress={following ? stop : start}
        >
          {following
            ? t("services.journalView.stop")
            : t("services.journalView.follow")}
        </Button>
        <Segmented<Level>
          value={level}
          onChange={setLevel}
          accessibilityLabel={t("services.journalView.level")}
          className="flex-1"
          options={[
            { value: "all", label: t("services.journalView.all") },
            { value: "warnings", label: t("services.journalView.warnings") },
            { value: "errors", label: t("services.journalView.errors") },
          ]}
        />
      </ActionRow>
      {following ? (
        <Notice busy>{unit ?? t("services.journalView.following")}</Notice>
      ) : unit ? (
        <Notice>{unit}</Notice>
      ) : null}
      {error ? <Notice tone="error">{error}</Notice> : null}
      {entries === null ? (
        <LoadingState className="flex-1" />
      ) : entries.length === 0 && !error ? (
        <EmptyState
          icon={LogIcon}
          title={t("services.journalView.nothingLogged")}
          hint={t("services.journalView.tryAnotherLevel")}
        />
      ) : (
        <ScrollView
          ref={scrollRef}
          contentContainerClassName="p-3"
          contentContainerStyle={{ paddingBottom: bottom + SPACE[3] }}
          onContentSizeChange={() =>
            following && scrollRef.current?.scrollToEnd({ animated: false })
          }
        >
          {entries.map((e, i) => (
            <Text
              key={`${e.time}-${i}`}
              selectable
              className={`text-small ${e.priority <= 3 ? "text-error" : e.priority === 4 ? "text-warn" : "text-fg-dim"}`}
              style={{ fontFamily: MONO_FONT }}
            >
              {timeOf(e.time)} {e.ident || e.unit}: {e.message}
            </Text>
          ))}
        </ScrollView>
      )}
    </View>
  );
}
