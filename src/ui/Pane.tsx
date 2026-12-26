import { ScrollView, View, type ViewProps } from "react-native";

type Edge = "top" | "bottom" | "left" | "right";

const EDGES: Record<Edge, string> = {
  top: "border-t",
  bottom: "border-b",
  left: "border-l",
  right: "border-r",
};

/**
 * An area with a line on the sides where it meets another one. Give the line
 * to one of the two, so there is never a double one.
 */
export function Pane({
  edge,
  tone = "content",
  className,
  ...props
}: ViewProps & {
  edge?: Edge | Edge[];
  /** Work sits on the content color, everything around it on the frame. */
  tone?: "content" | "frame";
  className?: string;
}) {
  const lines = edge ? [edge].flat().map((e) => EDGES[e]) : [];
  return (
    <View
      className={`border-line ${tone === "frame" ? "bg-frame" : "bg-content"} ${lines.join(" ")} ${className ?? ""}`}
      {...props}
    />
  );
}

/**
 * The row of buttons on top of a list or a form, on the content color: the
 * main button first, and what belongs at the right in `end`. The buttons
 * scroll when they don't fit, unless `fit` lets one of them shrink instead.
 */
export function ActionRow({
  children,
  end,
  fit,
  tone = "content",
  className,
}: {
  children?: React.ReactNode;
  end?: React.ReactNode;
  fit?: boolean;
  /** "frame" inside a sheet, which is all one color. */
  tone?: "content" | "frame";
  className?: string;
}) {
  return (
    <Pane
      edge="bottom"
      tone={tone}
      className={`flex-row items-center gap-2 px-3 py-1 ${className ?? ""}`}
    >
      {fit ? (
        <View className="min-w-0 flex-1 flex-row items-center gap-2">
          {children}
        </View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          className="flex-1"
          contentContainerStyle={{ alignItems: "center", flexGrow: 1 }}
        >
          <View className="flex-1 flex-row items-center gap-2">{children}</View>
        </ScrollView>
      )}
      {end ? (
        <View className="shrink-0 flex-row items-center gap-2">{end}</View>
      ) : null}
    </Pane>
  );
}
