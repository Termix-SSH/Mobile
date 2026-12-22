import type { ReactNode } from "react";
import { View } from "react-native";
import type { FeatureIcon } from "@/core/features/types";
import { hostTone, useHostListPrefs } from "@/core/host-list-prefs";
import { Button, Card, Rows, StatusDot, Text } from "@/ui";

/** The card every Home dashboard card draws in. */
export function HomeCard({
  title,
  icon,
  meta,
  action,
  onAction,
  loading,
  error,
  padded = false,
  children,
}: {
  title: string;
  icon: FeatureIcon;
  /** Small text at the right of the title, like a count. */
  meta?: string;
  /** Link at the right of the title, like "See all". */
  action?: string;
  onAction?: () => void;
  loading?: boolean;
  error?: string | null;
  /** Pads the body, for cards that aren't rows. */
  padded?: boolean;
  children?: ReactNode;
}) {
  return (
    <Card
      title={title}
      icon={icon}
      loading={loading && !error}
      bodyClassName={error || padded ? "p-3" : ""}
      actions={
        <>
          {meta ? (
            <Text className="pr-2 text-small text-fg-dim">{meta}</Text>
          ) : null}
          {action && onAction ? (
            <Button size="sm" variant="link" onPress={onAction}>
              {action}
            </Button>
          ) : null}
        </>
      }
    >
      {error ? (
        <Text className="text-small text-fg-dim">{error}</Text>
      ) : padded ? (
        children
      ) : (
        <Rows>{children}</Rows>
      )}
    </Card>
  );
}

/** One label and value in a card's stat grid. */
export function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "good" | "bad";
}) {
  const ink =
    tone === "good" ? "text-ok" : tone === "bad" ? "text-error" : "text-fg";
  return (
    <View className="min-w-0 flex-1">
      <Text className="text-small text-fg-dim" numberOfLines={1}>
        {label}
      </Text>
      <Text weight="strong" className={`text-large ${ink}`} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

/** A small round status mark. */
export function Dot({ state }: { state: "online" | "offline" | "unknown" }) {
  const { statusColors } = useHostListPrefs();
  return <StatusDot tone={hostTone(state, statusColors)} />;
}
