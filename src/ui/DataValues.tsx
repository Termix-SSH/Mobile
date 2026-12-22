import { View } from "react-native";
import type {
  DataBar,
  DataStat,
  DataTone,
  DataValue,
} from "@/core/data-values/data-value";
import { Badge, StatusDot, type BadgeVariant, type StatusTone } from "./Badge";
import { Meter, type MeterTone } from "./Meter";
import { Text } from "./Text";

/**
 * "row": items side by side (host rows). "stack": one per line (cards).
 * Same names as the web's DataValues.
 */
export type DataLayout = "row" | "stack";

const TEXT: Record<DataTone, string> = {
  default: "text-fg",
  good: "text-ok",
  warn: "text-warn",
  bad: "text-error",
  muted: "text-fg-dim",
};
const FILL: Record<DataTone, MeterTone | "accent"> = {
  default: "accent",
  good: "ok",
  warn: "warn",
  bad: "error",
  muted: "none",
};
const DOT: Record<DataTone, StatusTone> = {
  default: "accent",
  good: "ok",
  warn: "warn",
  bad: "error",
  muted: "off",
};
const BADGE: Record<DataTone, BadgeVariant> = {
  default: "neutral",
  good: "ok",
  warn: "warn",
  bad: "error",
  muted: "neutral",
};

function Bar({ item, layout }: { item: DataBar; layout: DataLayout }) {
  const percent = item.value === null ? null : item.value * 100;
  const text = percent === null ? "-" : `${Math.round(percent)}%`;
  // With no tone of its own a bar warns by how full it is.
  const fill = item.tone && item.value !== null ? FILL[item.tone] : undefined;
  if (layout === "stack") {
    return (
      <View testID="data-bar">
        <Meter
          percent={percent}
          fill={fill}
          label={item.label}
          value={item.detail ? `${text} ${item.detail}` : text}
        />
      </View>
    );
  }
  return (
    <View className="flex-row items-center gap-1" testID="data-bar">
      <Text className="text-small text-fg-dim">{item.label}</Text>
      <View className="w-control">
        <Meter percent={percent} fill={fill} />
      </View>
      <Text className="text-small text-fg-dim">{text}</Text>
    </View>
  );
}

function statText(item: DataStat): string {
  if (item.value === null || item.value === "") return "-";
  return item.unit ? `${item.value} ${item.unit}` : String(item.value);
}

function Stat({ item, layout }: { item: DataStat; layout: DataLayout }) {
  return (
    <View
      className={
        layout === "stack"
          ? "flex-row justify-between gap-2"
          : "flex-row items-center gap-1"
      }
      testID="data-stat"
    >
      <Text className="text-small text-fg-dim" numberOfLines={1}>
        {item.label}
      </Text>
      <Text
        className={`text-small ${TEXT[item.tone ?? "default"]}`}
        numberOfLines={1}
      >
        {statText(item)}
      </Text>
    </View>
  );
}

function Part({ value, layout }: { value: DataValue; layout: DataLayout }) {
  switch (value.shape) {
    case "bars":
      return (
        <>
          {value.items.map((item, index) => (
            <Bar key={`${item.label}-${index}`} item={item} layout={layout} />
          ))}
        </>
      );
    case "stat":
      return (
        <>
          {value.items.map((item, index) => (
            <Stat key={`${item.label}-${index}`} item={item} layout={layout} />
          ))}
        </>
      );
    case "badge":
      return (
        <View testID="data-badge">
          <Badge variant={BADGE[value.tone ?? "default"]}>{value.label}</Badge>
        </View>
      );
    case "dot":
      return (
        <View testID="data-dot">
          <StatusDot tone={DOT[value.tone]} label={value.label || undefined} />
        </View>
      );
    case "text":
      return (
        <Text
          className={`text-small ${TEXT[value.tone ?? "muted"]}`}
          numberOfLines={1}
        >
          {value.text}
        </Text>
      );
  }
}

/** Draws checked data values, the same shapes the web draws. */
export function DataValues({
  values,
  layout = "row",
}: {
  values: DataValue[] | null | undefined;
  layout?: DataLayout;
}) {
  if (!values || values.length === 0) return null;
  return (
    <View
      className={
        layout === "stack" ? "gap-2" : "flex-row flex-wrap items-center gap-3"
      }
    >
      {values.map((value, index) => (
        <Part key={`${value.shape}-${index}`} value={value} layout={layout} />
      ))}
    </View>
  );
}
